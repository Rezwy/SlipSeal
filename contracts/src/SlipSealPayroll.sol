// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialUSDC} from "./interfaces/IConfidentialUSDC.sol";
import {IERC7984Receiver} from "./interfaces/IERC7984Receiver.sol";

/// @title SlipSealPayroll
/// @notice Confidential multi-organization payroll & selective-disclosure treasury on BNB Chain (Zama FHEVM).
/// @dev All salary, bonus, deduction, vault balance, and aggregate expenditure values remain encrypted (`euint64`).
///      Access control (ACL) strictly enforces:
///      - Vault balance & cumulative all-time total: Organization admin only.
///      - Employee base salary & payslips: Organization admin + specific employee only (never auditor or peers).
///      - Period aggregates: Organization admin + active auditor at execution time (or explicit grant).
contract SlipSealPayroll is ZamaBscConfig, IERC7984Receiver {
    // -------------------------------------------------------------------------
    // Constants & Immutables
    // -------------------------------------------------------------------------

    uint256 public constant MAX_BATCH_SIZE = 20;
    uint256 public constant MAX_NAME_LENGTH = 64;
    uint256 public constant MAX_PERIOD_LABEL_LENGTH = 64;

    IConfidentialUSDC public immutable CONFIDENTIAL_TOKEN;

    // -------------------------------------------------------------------------
    // Types
    // -------------------------------------------------------------------------

    struct Organization {
        address admin;
        address auditor;
        string name;
        uint256 periodCount;
        uint256 createdAt;
        euint64 vaultBalance;
        euint64 totalPaidAllTime;
    }

    struct Employee {
        bool exists;
        bool active;
        euint64 encryptedBaseSalary;
        uint256 lastPaidPeriod;
        uint256 updatedAt;
    }

    struct PeriodSummary {
        bool exists;
        string periodLabel;
        uint256 recipientCount;
        uint256 timestamp;
        euint64 encryptedTotalPaid;
    }

    struct Payslip {
        bool exists;
        uint256 periodId;
        address recipient;
        euint64 encryptedGross;
        euint64 encryptedBonus;
        euint64 encryptedDeduction;
        euint64 encryptedNetAmount;
        uint256 timestamp;
    }

    struct PayrollExecCtx {
        uint256 orgId;
        uint256 periodId;
        address admin;
        euint64 zero;
        euint64 vaultBalance;
        euint64 periodTotal;
    }

    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------

    error InvalidTokenAddress();
    error OrganizationNotFound(uint256 orgId);
    error UnauthorizedAdmin(uint256 orgId, address caller);
    error UnauthorizedTokenCallback(address caller);
    error InvalidNameLength(uint256 length);
    error InvalidPeriodLabelLength(uint256 length);
    error InvalidEmployeeAddress(address employee);
    error EmployeeNotFound(uint256 orgId, address employee);
    error EmployeeNotActive(uint256 orgId, address employee);
    error EmptyBatch();
    error BatchTooLarge(uint256 size, uint256 maxSize);
    error ArrayLengthMismatch();
    error DuplicateRecipientInPeriod(address recipient, uint256 periodId);
    error PeriodNotFound(uint256 orgId, uint256 periodId);
    error AuditorNotSet(uint256 orgId);
    error InvalidCallbackData();
    error ReentrancyGuardReentrantCall();

    // -------------------------------------------------------------------------
    // Events (Privacy-preserving: only metadata and ciphertext handles)
    // -------------------------------------------------------------------------

    event OrganizationRegistered(
        uint256 indexed orgId, address indexed admin, address indexed auditor, string name, uint256 timestamp
    );
    event AuditorUpdated(uint256 indexed orgId, address indexed previousAuditor, address indexed newAuditor);
    event AuditorPeriodAccessGranted(uint256 indexed orgId, uint256 indexed periodId, address indexed auditor);
    event VaultDeposited(uint256 indexed orgId, address indexed sender, bytes32 indexed amountHandle);
    event VaultWithdrawn(uint256 indexed orgId, address indexed recipient, bytes32 indexed amountHandle);
    event EmployeeUpserted(uint256 indexed orgId, address indexed employee, bytes32 indexed salaryHandle);
    event EmployeeStatusUpdated(uint256 indexed orgId, address indexed employee, bool active);
    event PayslipRecorded(
        uint256 indexed orgId, uint256 indexed periodId, address indexed recipient, bytes32 netAmountHandle
    );
    event PayrollExecuted(
        uint256 indexed orgId,
        uint256 indexed periodId,
        uint256 recipientCount,
        string periodLabel,
        bytes32 totalPaidHandle,
        uint256 timestamp
    );

    // -------------------------------------------------------------------------
    // Storage
    // -------------------------------------------------------------------------

    uint256 public orgCount;
    bool private _locked;

    mapping(uint256 orgId => Organization) private _organizations;
    mapping(uint256 orgId => address[]) private _orgEmployees;
    mapping(uint256 orgId => mapping(address employee => Employee)) private _employees;
    mapping(uint256 orgId => mapping(uint256 periodId => PeriodSummary)) private _periods;
    mapping(uint256 orgId => mapping(uint256 periodId => address[])) private _periodRecipients;
    mapping(uint256 orgId => mapping(uint256 periodId => mapping(address employee => Payslip))) private _payslips;

    // Reverse index arrays for fast frontend role discovery
    mapping(address admin => uint256[]) private _adminOrgIds;
    mapping(address employee => uint256[]) private _employeeOrgIds;
    mapping(address auditor => uint256[]) private _auditorOrgIds;
    mapping(address auditor => mapping(uint256 orgId => uint256)) private _auditorOrgIndexPlusOne;

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------

    modifier onlyOrgAdmin(uint256 orgId) {
        _checkOrgAdmin(orgId);
        _;
    }

    modifier nonReentrant() {
        if (_locked) revert ReentrancyGuardReentrantCall();
        _locked = true;
        _;
        _locked = false;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    constructor(address confidentialToken_) {
        if (confidentialToken_ == address(0) || confidentialToken_.code.length == 0) {
            revert InvalidTokenAddress();
        }
        CONFIDENTIAL_TOKEN = IConfidentialUSDC(confidentialToken_);
    }

    // -------------------------------------------------------------------------
    // Organization Management
    // -------------------------------------------------------------------------

    /// @notice Register a new organization owned by `msg.sender`.
    /// @param name Public organization display label (1..64 bytes).
    /// @param auditor Optional auditor address allowed to decrypt period aggregate totals (or address(0)).
    /// @return orgId Newly assigned organization identifier (starts at 1).
    function registerOrganization(string calldata name, address auditor) external returns (uint256 orgId) {
        uint256 nameLen = bytes(name).length;
        if (nameLen == 0 || nameLen > MAX_NAME_LENGTH) revert InvalidNameLength(nameLen);

        orgId = ++orgCount;
        Organization storage org = _organizations[orgId];
        org.admin = msg.sender;
        org.auditor = auditor;
        org.name = name;
        org.createdAt = block.timestamp;

        _adminOrgIds[msg.sender].push(orgId);
        if (auditor != address(0)) {
            _addAuditorOrg(auditor, orgId);
        }

        emit OrganizationRegistered(orgId, msg.sender, auditor, name, block.timestamp);
    }

    /// @notice Update the active auditor for future payroll periods.
    /// @dev Previously executed periods keep their existing ACLs (append-only in FHEVM); the previous auditor
    ///      will NOT receive access to any future period aggregates, and the new auditor only receives future
    ///      periods unless explicitly granted via {grantAuditorPeriodAccess}.
    function setAuditor(uint256 orgId, address newAuditor) external onlyOrgAdmin(orgId) {
        Organization storage org = _organizations[orgId];
        address prevAuditor = org.auditor;
        if (prevAuditor == newAuditor) return;

        if (prevAuditor != address(0)) {
            _removeAuditorOrg(prevAuditor, orgId);
        }
        org.auditor = newAuditor;
        if (newAuditor != address(0)) {
            _addAuditorOrg(newAuditor, orgId);
        }

        emit AuditorUpdated(orgId, prevAuditor, newAuditor);
    }

    /// @notice Explicitly grant the currently active auditor ACL access to an existing period's aggregate total.
    /// @dev Never grants access to individual employee salaries or payslips.
    function grantAuditorPeriodAccess(uint256 orgId, uint256 periodId) external onlyOrgAdmin(orgId) {
        Organization storage org = _organizations[orgId];
        if (org.auditor == address(0)) revert AuditorNotSet(orgId);

        PeriodSummary storage period = _periods[orgId][periodId];
        if (!period.exists) revert PeriodNotFound(orgId, periodId);

        FHE.allow(period.encryptedTotalPaid, org.auditor);
        emit AuditorPeriodAccessGranted(orgId, periodId, org.auditor);
    }

    // -------------------------------------------------------------------------
    // Treasury Vault (Deposit & Withdraw)
    // -------------------------------------------------------------------------

    /// @notice Deposit confidential tokens into an organization's payroll vault.
    /// @dev Caller must first authorize this contract via `CONFIDENTIAL_TOKEN.setOperator(address(this), until)`.
    ///      Uses the actual `transferred` ciphertext returned by ERC-7984 so insufficient wallet balance credits 0.
    function depositConfidential(uint256 orgId, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        onlyOrgAdmin(orgId)
        nonReentrant
    {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(CONFIDENTIAL_TOKEN));
        euint64 transferred = CONFIDENTIAL_TOKEN.confidentialTransferFrom(msg.sender, address(this), amount);

        _creditVault(orgId, transferred);
        emit VaultDeposited(orgId, msg.sender, euint64.unwrap(transferred));
    }

    /// @notice Withdraw confidential tokens from an organization's payroll vault back to the admin wallet.
    /// @dev Never reverts on insufficient encrypted vault balance; transfers 0 instead to prevent balance leakage.
    function withdrawConfidential(uint256 orgId, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        onlyOrgAdmin(orgId)
        nonReentrant
    {
        Organization storage org = _organizations[orgId];
        euint64 requested = FHE.fromExternal(encryptedAmount, inputProof);
        euint64 currentBalance = FHE.isInitialized(org.vaultBalance) ? org.vaultBalance : FHE.asEuint64(0);

        ebool canWithdraw = FHE.le(requested, currentBalance);
        euint64 withdrawAmount = FHE.select(canWithdraw, requested, FHE.asEuint64(0));

        FHE.allowTransient(withdrawAmount, address(CONFIDENTIAL_TOKEN));
        euint64 transferred = CONFIDENTIAL_TOKEN.confidentialTransfer(org.admin, withdrawAmount);

        euint64 newBalance = FHE.sub(currentBalance, transferred);
        org.vaultBalance = newBalance;
        FHE.allowThis(newBalance);
        FHE.allow(newBalance, org.admin);

        emit VaultWithdrawn(orgId, org.admin, euint64.unwrap(transferred));
    }

    /// @inheritdoc IERC7984Receiver
    /// @notice Supports 1-transaction vault deposits via `CONFIDENTIAL_TOKEN.confidentialTransferAndCall`.
    /// @param data ABI-encoded `uint256 orgId`.
    function onConfidentialTransferReceived(address operator, address from, euint64 amount, bytes calldata data)
        external
        nonReentrant
        returns (ebool)
    {
        if (msg.sender != address(CONFIDENTIAL_TOKEN)) revert UnauthorizedTokenCallback(msg.sender);
        if (data.length != 32) revert InvalidCallbackData();

        uint256 orgId = abi.decode(data, (uint256));
        Organization storage org = _organizations[orgId];
        if (org.admin == address(0)) revert OrganizationNotFound(orgId);
        if (from != org.admin && operator != org.admin) {
            revert UnauthorizedAdmin(orgId, from);
        }

        _creditVault(orgId, amount);
        emit VaultDeposited(orgId, from, euint64.unwrap(amount));

        ebool accepted = FHE.asEbool(true);
        FHE.allowTransient(accepted, address(CONFIDENTIAL_TOKEN));
        return accepted;
    }

    // -------------------------------------------------------------------------
    // Employee Registry
    // -------------------------------------------------------------------------

    /// @notice Add a new employee or update an existing employee's encrypted base salary.
    /// @dev Salary ACL is granted strictly to this contract, org admin, and the employee.
    function upsertEmployee(
        uint256 orgId,
        address employee,
        externalEuint64 encryptedBaseSalary,
        bytes calldata inputProof
    ) external onlyOrgAdmin(orgId) {
        if (
            employee == address(0) || employee == address(this) || employee == address(CONFIDENTIAL_TOKEN)
        ) {
            revert InvalidEmployeeAddress(employee);
        }

        Organization storage org = _organizations[orgId];
        Employee storage emp = _employees[orgId][employee];
        euint64 salary = FHE.fromExternal(encryptedBaseSalary, inputProof);

        FHE.allowThis(salary);
        FHE.allow(salary, org.admin);
        FHE.allow(salary, employee);

        if (!emp.exists) {
            emp.exists = true;
            _orgEmployees[orgId].push(employee);
            _employeeOrgIds[employee].push(orgId);
        }
        emp.active = true;
        emp.encryptedBaseSalary = salary;
        emp.updatedAt = block.timestamp;

        emit EmployeeUpserted(orgId, employee, euint64.unwrap(salary));
    }

    /// @notice Activate or deactivate an employee without erasing historical payslips.
    function setEmployeeActive(uint256 orgId, address employee, bool active) external onlyOrgAdmin(orgId) {
        Employee storage emp = _employees[orgId][employee];
        if (!emp.exists) revert EmployeeNotFound(orgId, employee);

        emp.active = active;
        emp.updatedAt = block.timestamp;

        emit EmployeeStatusUpdated(orgId, employee, active);
    }

    // -------------------------------------------------------------------------
    // Encrypted Batch Payroll
    // -------------------------------------------------------------------------

    /// @notice Execute a confidential batch payroll period.
    /// @dev All arithmetic runs homomorphically on `euint64` ciphertexts:
    ///      - Overflowing bonuses are safely ignored (bonus clamped to 0).
    ///      - Deductions exceeding gross are clamped to gross so net never underflows.
    ///      - Insufficient vault balance pays 0 instead of reverting (prevents revert-branch leakage).
    /// @param orgId Target organization ID.
    /// @param periodLabel Public human-readable period label (1..64 bytes, e.g., "December 2026").
    /// @param recipients Active employee addresses to pay (max `MAX_BATCH_SIZE`, no duplicates).
    /// @param encryptedBonuses Encrypted bonus handles corresponding to `recipients` (0 if none).
    /// @param encryptedDeductions Encrypted deduction handles corresponding to `recipients` (0 if none).
    /// @param inputProof Shared Zama input proof covering all bonus and deduction handles.
    /// @return periodId Newly created payroll period ID for this organization.
    function runPayroll(
        uint256 orgId,
        string calldata periodLabel,
        address[] calldata recipients,
        externalEuint64[] calldata encryptedBonuses,
        externalEuint64[] calldata encryptedDeductions,
        bytes calldata inputProof
    ) external onlyOrgAdmin(orgId) nonReentrant returns (uint256 periodId) {
        _validatePayrollBatch(periodLabel, recipients.length, encryptedBonuses.length, encryptedDeductions.length);

        PayrollExecCtx memory ctx = _initPayrollCtx(orgId);
        periodId = ctx.periodId;

        for (uint256 i = 0; i < recipients.length; i++) {
            _processEmployeePayment(ctx, recipients[i], encryptedBonuses[i], encryptedDeductions[i], inputProof);
        }

        _finalizePayrollPeriod(ctx, periodLabel, recipients.length);
    }

    // -------------------------------------------------------------------------
    // View Functions
    // -------------------------------------------------------------------------

    function getOrganization(uint256 orgId)
        external
        view
        returns (
            address admin,
            address auditor,
            string memory name,
            uint256 periodCount,
            uint256 employeeCount,
            uint256 createdAt,
            euint64 vaultBalance,
            euint64 totalPaidAllTime
        )
    {
        Organization storage org = _organizations[orgId];
        if (org.admin == address(0)) revert OrganizationNotFound(orgId);
        return (
            org.admin,
            org.auditor,
            org.name,
            org.periodCount,
            _orgEmployees[orgId].length,
            org.createdAt,
            org.vaultBalance,
            org.totalPaidAllTime
        );
    }

    function getEmployee(uint256 orgId, address employee)
        external
        view
        returns (bool exists, bool active, euint64 encryptedBaseSalary, uint256 lastPaidPeriod, uint256 updatedAt)
    {
        Employee storage emp = _employees[orgId][employee];
        return (emp.exists, emp.active, emp.encryptedBaseSalary, emp.lastPaidPeriod, emp.updatedAt);
    }

    function getEmployeeList(uint256 orgId) external view returns (address[] memory) {
        return _orgEmployees[orgId];
    }

    function getPeriodSummary(uint256 orgId, uint256 periodId)
        external
        view
        returns (
            bool exists,
            string memory periodLabel,
            uint256 recipientCount,
            uint256 timestamp,
            euint64 encryptedTotalPaid
        )
    {
        PeriodSummary storage period = _periods[orgId][periodId];
        return (period.exists, period.periodLabel, period.recipientCount, period.timestamp, period.encryptedTotalPaid);
    }

    function getPeriodRecipients(uint256 orgId, uint256 periodId) external view returns (address[] memory) {
        return _periodRecipients[orgId][periodId];
    }

    function getPayslip(uint256 orgId, uint256 periodId, address employee) external view returns (Payslip memory) {
        return _payslips[orgId][periodId][employee];
    }

    function getMyPayslip(uint256 orgId, uint256 periodId) external view returns (Payslip memory) {
        return _payslips[orgId][periodId][msg.sender];
    }

    function getAdminOrgIds(address admin) external view returns (uint256[] memory) {
        return _adminOrgIds[admin];
    }

    function getEmployeeOrgIds(address employee) external view returns (uint256[] memory) {
        return _employeeOrgIds[employee];
    }

    function getAuditorOrgIds(address auditor) external view returns (uint256[] memory) {
        return _auditorOrgIds[auditor];
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    function _checkOrgAdmin(uint256 orgId) internal view {
        address admin = _organizations[orgId].admin;
        if (admin == address(0)) revert OrganizationNotFound(orgId);
        if (msg.sender != admin) revert UnauthorizedAdmin(orgId, msg.sender);
    }

    function _creditVault(uint256 orgId, euint64 amount) internal {
        Organization storage org = _organizations[orgId];
        euint64 newBalance = FHE.isInitialized(org.vaultBalance) ? FHE.add(org.vaultBalance, amount) : amount;
        org.vaultBalance = newBalance;
        FHE.allowThis(newBalance);
        FHE.allow(newBalance, org.admin);
    }

    function _validatePayrollBatch(
        string calldata periodLabel,
        uint256 recipientCount,
        uint256 bonusCount,
        uint256 deductionCount
    ) internal pure {
        uint256 labelLen = bytes(periodLabel).length;
        if (labelLen == 0 || labelLen > MAX_PERIOD_LABEL_LENGTH) revert InvalidPeriodLabelLength(labelLen);
        if (recipientCount == 0) revert EmptyBatch();
        if (recipientCount > MAX_BATCH_SIZE) revert BatchTooLarge(recipientCount, MAX_BATCH_SIZE);
        if (bonusCount != recipientCount || deductionCount != recipientCount) {
            revert ArrayLengthMismatch();
        }
    }

    function _initPayrollCtx(uint256 orgId) internal returns (PayrollExecCtx memory ctx) {
        Organization storage org = _organizations[orgId];
        uint256 periodId = ++org.periodCount;
        ctx = PayrollExecCtx({
            orgId: orgId,
            periodId: periodId,
            admin: org.admin,
            zero: FHE.asEuint64(0),
            vaultBalance: FHE.isInitialized(org.vaultBalance) ? org.vaultBalance : FHE.asEuint64(0),
            periodTotal: FHE.asEuint64(0)
        });
    }

    function _finalizePayrollPeriod(PayrollExecCtx memory ctx, string calldata periodLabel, uint256 count) internal {
        Organization storage org = _organizations[ctx.orgId];

        // Persist updated vault balance (Admin only)
        org.vaultBalance = ctx.vaultBalance;
        FHE.allowThis(ctx.vaultBalance);
        FHE.allow(ctx.vaultBalance, org.admin);

        // Persist period summary (Admin + current Auditor only)
        PeriodSummary storage period = _periods[ctx.orgId][ctx.periodId];
        period.exists = true;
        period.periodLabel = periodLabel;
        period.recipientCount = count;
        period.timestamp = block.timestamp;
        period.encryptedTotalPaid = ctx.periodTotal;

        FHE.allowThis(ctx.periodTotal);
        FHE.allow(ctx.periodTotal, org.admin);
        if (org.auditor != address(0)) {
            FHE.allow(ctx.periodTotal, org.auditor);
        }

        // Persist cumulative all-time paid total (Admin only so rotated auditors cannot infer prior periods).
        // Always execute FHE.add against `zero` on period 1 so `newAllTime` gets a distinct handle from `periodTotal`.
        euint64 previousAllTime = FHE.isInitialized(org.totalPaidAllTime) ? org.totalPaidAllTime : ctx.zero;
        euint64 newAllTime = FHE.add(previousAllTime, ctx.periodTotal);
        org.totalPaidAllTime = newAllTime;
        FHE.allowThis(newAllTime);
        FHE.allow(newAllTime, org.admin);

        emit PayrollExecuted(
            ctx.orgId, ctx.periodId, count, periodLabel, euint64.unwrap(ctx.periodTotal), block.timestamp
        );
    }

    function _computePayAmounts(euint64 base, euint64 bonus, euint64 deduction, euint64 zero)
        internal
        returns (euint64 gross, euint64 appliedBonus, euint64 appliedDeduction, euint64 netRequested)
    {
        // Overflow-safe gross = baseSalary + bonus
        euint64 rawGross = FHE.add(base, bonus);
        ebool noOverflow = FHE.ge(rawGross, base);
        gross = FHE.select(noOverflow, rawGross, base);
        appliedBonus = FHE.select(noOverflow, bonus, zero);

        // Underflow-safe net = gross - min(deduction, gross)
        ebool validDeduction = FHE.le(deduction, gross);
        appliedDeduction = FHE.select(validDeduction, deduction, gross);
        netRequested = FHE.sub(gross, appliedDeduction);
    }

    function _processEmployeePayment(
        PayrollExecCtx memory ctx,
        address recipient,
        externalEuint64 encBonus,
        externalEuint64 encDeduction,
        bytes calldata inputProof
    ) internal {
        Employee storage emp = _employees[ctx.orgId][recipient];
        if (!emp.exists) revert EmployeeNotFound(ctx.orgId, recipient);
        if (!emp.active) revert EmployeeNotActive(ctx.orgId, recipient);
        if (emp.lastPaidPeriod == ctx.periodId) revert DuplicateRecipientInPeriod(recipient, ctx.periodId);
        emp.lastPaidPeriod = ctx.periodId;

        (euint64 gross, euint64 appliedBonus, euint64 appliedDeduction, euint64 netRequested) = _computePayAmounts(
            emp.encryptedBaseSalary,
            FHE.fromExternal(encBonus, inputProof),
            FHE.fromExternal(encDeduction, inputProof),
            ctx.zero
        );

        // Vault-sufficiency guard without revert branching
        euint64 payableAmount = FHE.select(FHE.le(netRequested, ctx.vaultBalance), netRequested, ctx.zero);

        FHE.allowTransient(payableAmount, address(CONFIDENTIAL_TOKEN));
        euint64 paid = CONFIDENTIAL_TOKEN.confidentialTransfer(recipient, payableAmount);

        ctx.vaultBalance = FHE.sub(ctx.vaultBalance, paid);
        ctx.periodTotal = FHE.add(ctx.periodTotal, paid);

        _storePayslip(ctx, recipient, gross, appliedBonus, appliedDeduction, paid);
    }

    function _storePayslip(
        PayrollExecCtx memory ctx,
        address recipient,
        euint64 gross,
        euint64 appliedBonus,
        euint64 appliedDeduction,
        euint64 paid
    ) internal {
        Payslip storage slip = _payslips[ctx.orgId][ctx.periodId][recipient];
        slip.exists = true;
        slip.periodId = ctx.periodId;
        slip.recipient = recipient;
        slip.encryptedGross = gross;
        slip.encryptedBonus = appliedBonus;
        slip.encryptedDeduction = appliedDeduction;
        slip.encryptedNetAmount = paid;
        slip.timestamp = block.timestamp;

        // Strict ACL: only contract, org admin, and recipient (NEVER auditor or peers)
        _allowPayslipField(gross, ctx.admin, recipient);
        _allowPayslipField(appliedBonus, ctx.admin, recipient);
        _allowPayslipField(appliedDeduction, ctx.admin, recipient);
        _allowPayslipField(paid, ctx.admin, recipient);

        _periodRecipients[ctx.orgId][ctx.periodId].push(recipient);
        emit PayslipRecorded(ctx.orgId, ctx.periodId, recipient, euint64.unwrap(paid));
    }

    function _allowPayslipField(euint64 field, address admin, address recipient) internal {
        FHE.allowThis(field);
        FHE.allow(field, admin);
        FHE.allow(field, recipient);
    }

    function _addAuditorOrg(address auditor, uint256 orgId) internal {
        if (_auditorOrgIndexPlusOne[auditor][orgId] != 0) return;
        _auditorOrgIds[auditor].push(orgId);
        _auditorOrgIndexPlusOne[auditor][orgId] = _auditorOrgIds[auditor].length;
    }

    function _removeAuditorOrg(address auditor, uint256 orgId) internal {
        uint256 idxPlusOne = _auditorOrgIndexPlusOne[auditor][orgId];
        if (idxPlusOne == 0) return;

        uint256 idx = idxPlusOne - 1;
        uint256[] storage list = _auditorOrgIds[auditor];
        uint256 lastIdx = list.length - 1;
        if (idx != lastIdx) {
            uint256 lastOrgId = list[lastIdx];
            list[idx] = lastOrgId;
            _auditorOrgIndexPlusOne[auditor][lastOrgId] = idx + 1;
        }
        list.pop();
        delete _auditorOrgIndexPlusOne[auditor][orgId];
    }
}
