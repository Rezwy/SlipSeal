// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {Vm} from "forge-std/Vm.sol";
import {IACL} from "@fhevm/forge/interfaces/IACL.sol";
import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import {TypedValue} from "@fhevm/forge/TypedValue.sol";

import {SlipSealPayroll} from "../src/SlipSealPayroll.sol";
import {MockUSDCMock} from "./mocks/MockUSDCMock.sol";
import {MockConfidentialUSDC} from "./mocks/MockConfidentialUSDC.sol";

contract SlipSealPayrollTest is TestFhevm {
    uint64 private constant USDC = 1e6;

    MockUSDCMock private usdc;
    MockConfidentialUSDC private cusdc;
    SlipSealPayroll private payroll;

    Account private admin;
    Account private admin2;
    Account private alice;
    Account private bob;
    Account private auditorA;
    Account private auditorB;
    Account private stranger;

    function setUp() public override {
        super.setUp();

        admin = makeAccount("admin");
        admin2 = makeAccount("admin2");
        alice = makeAccount("alice");
        bob = makeAccount("bob");
        auditorA = makeAccount("auditorA");
        auditorB = makeAccount("auditorB");
        stranger = makeAccount("stranger");

        usdc = new MockUSDCMock();
        cusdc = new MockConfidentialUSDC(address(usdc));
        payroll = new SlipSealPayroll(address(cusdc));
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    function _mintAndWrap(address user, uint64 amount) internal {
        usdc.mint(user, amount);
        vm.startPrank(user);
        usdc.approve(address(cusdc), amount);
        cusdc.wrap(user, amount);
        vm.stopPrank();
    }

    function _registerOrg(address orgAdmin, string memory name, address auditor) internal returns (uint256 orgId) {
        vm.prank(orgAdmin);
        orgId = payroll.registerOrganization(name, auditor);
    }

    function _deposit(address orgAdmin, uint256 orgId, uint64 amount) internal {
        vm.prank(orgAdmin);
        cusdc.setOperator(address(payroll), uint48(block.timestamp + 1 days));

        (externalEuint64 encAmt, bytes memory proof) = encryptUint64(amount, address(payroll), orgAdmin);
        vm.prank(orgAdmin);
        payroll.depositConfidential(orgId, encAmt, proof);
    }

    function _upsertEmployee(address orgAdmin, uint256 orgId, address emp, uint64 baseSalary) internal {
        (externalEuint64 encSalary, bytes memory proof) = encryptUint64(baseSalary, address(payroll), orgAdmin);
        vm.prank(orgAdmin);
        payroll.upsertEmployee(orgId, emp, encSalary, proof);
    }

    struct TwoEmpParams {
        address orgAdmin;
        uint256 orgId;
        string label;
        address emp1;
        uint64 bonus1;
        uint64 ded1;
        address emp2;
        uint64 bonus2;
        uint64 ded2;
    }

    function _runTwoEmployeePayroll(TwoEmpParams memory p) internal returns (uint256 periodId) {
        TypedValue[] memory vals = new TypedValue[](4);
        vals[0] = tvUint64(p.bonus1);
        vals[1] = tvUint64(p.ded1);
        vals[2] = tvUint64(p.bonus2);
        vals[3] = tvUint64(p.ded2);

        EncryptedInput memory enc = encryptValues(vals, address(payroll), p.orgAdmin);

        address[] memory recipients = new address[](2);
        recipients[0] = p.emp1;
        recipients[1] = p.emp2;

        externalEuint64[] memory bonuses = new externalEuint64[](2);
        bonuses[0] = enc.externalEuint64At(0);
        bonuses[1] = enc.externalEuint64At(2);

        externalEuint64[] memory deductions = new externalEuint64[](2);
        deductions[0] = enc.externalEuint64At(1);
        deductions[1] = enc.externalEuint64At(3);

        vm.prank(p.orgAdmin);
        periodId = payroll.runPayroll(p.orgId, p.label, recipients, bonuses, deductions, enc.inputProof());
    }

    function _runOneEmployeePayroll(
        address orgAdmin,
        uint256 orgId,
        string memory label,
        address emp,
        uint64 bonus,
        uint64 ded
    ) internal returns (uint256 periodId) {
        EncryptedInput memory enc = encryptValues(tvUint64(bonus), tvUint64(ded), address(payroll), orgAdmin);

        address[] memory recipients = new address[](1);
        recipients[0] = emp;

        externalEuint64[] memory bonuses = new externalEuint64[](1);
        bonuses[0] = enc.externalEuint64At(0);

        externalEuint64[] memory deductions = new externalEuint64[](1);
        deductions[0] = enc.externalEuint64At(1);

        vm.prank(orgAdmin);
        periodId = payroll.runPayroll(orgId, label, recipients, bonuses, deductions, enc.inputProof());
    }

    function externalDecrypt(euint64 handle, uint256 userKey) external returns (uint64) {
        return decrypt(handle, address(payroll), userKey);
    }

    function _assertCannotDecrypt(euint64 handle, address user, uint256 userKey) internal {
        IACL acl = IACL(getCoprocessorConfig(address(payroll)).ACLAddress);
        assertFalse(acl.isAllowed(euint64.unwrap(handle), user), "user should not have ACL allowance");
        assertFalse(acl.persistAllowed(euint64.unwrap(handle), user), "user should not have persistent ACL");
        bool reverted;
        try this.externalDecrypt(handle, userKey) returns (uint64) {
            reverted = false;
        } catch (bytes memory) {
            reverted = true;
        }
        assertTrue(reverted, "unauthorized decrypt should revert");
    }

    // -------------------------------------------------------------------------
    // End-to-End Happy Path
    // -------------------------------------------------------------------------

    function test_endToEndPayrollAndUnwrap() public {
        // 1. Mint USDCMock & wrap to cUSDCMock (1:1)
        _mintAndWrap(admin.addr, 20_000 * USDC);
        assertEq(usdc.balanceOf(admin.addr), 0);
        assertEq(decrypt(cusdc.confidentialBalanceOf(admin.addr), address(cusdc), admin.key), 20_000 * USDC);

        // 2. Register org with auditorA & deposit vault
        uint256 orgId = _registerOrg(admin.addr, "SlipSeal Labs", auditorA.addr);
        _deposit(admin.addr, orgId, 15_000 * USDC);

        // Verify reverse index lookups
        assertEq(payroll.getAdminOrgIds(admin.addr).length, 1);
        assertEq(payroll.getAdminOrgIds(admin.addr)[0], orgId);
        assertEq(payroll.getAuditorOrgIds(auditorA.addr).length, 1);
        assertEq(payroll.getAuditorOrgIds(auditorA.addr)[0], orgId);

        // 3. Add Alice (5,000) & Bob (3,500)
        _upsertEmployee(admin.addr, orgId, alice.addr, 5_000 * USDC);
        _upsertEmployee(admin.addr, orgId, bob.addr, 3_500 * USDC);
        assertEq(payroll.getEmployeeList(orgId).length, 2);
        assertEq(payroll.getEmployeeOrgIds(alice.addr)[0], orgId);
        assertEq(payroll.getEmployeeOrgIds(bob.addr)[0], orgId);

        // 4. Run batch payroll:
        //    Alice: 5,000 + 500 bonus - 200 deduction = 5,300
        //    Bob:   3,500 + 0 bonus   - 100 deduction = 3,400
        //    Total: 8,700 | Remaining Vault: 6,300
        uint256 periodId = _runTwoEmployeePayroll(
            TwoEmpParams({
                orgAdmin: admin.addr,
                orgId: orgId,
                label: "December 2026",
                emp1: alice.addr,
                bonus1: 500 * USDC,
                ded1: 200 * USDC,
                emp2: bob.addr,
                bonus2: 0,
                ded2: 100 * USDC
            })
        );
        assertEq(periodId, 1);

        // 5. Admin verifies vault balance, period total, and all-time total
        {
            (
                address orgAdminAddr,
                address orgAuditorAddr,
                string memory orgName,
                uint256 periodCount,
                uint256 employeeCount,
                ,
                euint64 vaultBal,
                euint64 allTimeTotal
            ) = payroll.getOrganization(orgId);
            assertEq(orgAdminAddr, admin.addr);
            assertEq(orgAuditorAddr, auditorA.addr);
            assertEq(orgName, "SlipSeal Labs");
            assertEq(periodCount, 1);
            assertEq(employeeCount, 2);
            assertEq(decrypt(vaultBal, address(payroll), admin.key), 6_300 * USDC);
            assertEq(decrypt(allTimeTotal, address(payroll), admin.key), 8_700 * USDC);
        }

        // 6. Auditor verifies period total aggregate
        {
            (bool pExists, string memory pLabel, uint256 recCount,, euint64 totalPaid) =
                payroll.getPeriodSummary(orgId, periodId);
            assertTrue(pExists);
            assertEq(pLabel, "December 2026");
            assertEq(recCount, 2);
            assertEq(decrypt(totalPaid, address(payroll), auditorA.key), 8_700 * USDC);
            assertEq(decrypt(totalPaid, address(payroll), admin.key), 8_700 * USDC);
        }

        // 7. Alice decrypts her own payslip via getMyPayslip
        {
            vm.prank(alice.addr);
            SlipSealPayroll.Payslip memory aliceSlip = payroll.getMyPayslip(orgId, periodId);
            assertTrue(aliceSlip.exists);
            assertEq(aliceSlip.recipient, alice.addr);
            assertEq(decrypt(aliceSlip.encryptedGross, address(payroll), alice.key), 5_500 * USDC);
            assertEq(decrypt(aliceSlip.encryptedBonus, address(payroll), alice.key), 500 * USDC);
            assertEq(decrypt(aliceSlip.encryptedDeduction, address(payroll), alice.key), 200 * USDC);
            assertEq(decrypt(aliceSlip.encryptedNetAmount, address(payroll), alice.key), 5_300 * USDC);
            assertEq(decrypt(aliceSlip.encryptedNetAmount, address(payroll), admin.key), 5_300 * USDC);
        }

        // 8. Bob decrypts his own payslip & cUSDCMock balance
        {
            SlipSealPayroll.Payslip memory bobSlip = payroll.getPayslip(orgId, periodId, bob.addr);
            assertEq(decrypt(bobSlip.encryptedGross, address(payroll), bob.key), 3_500 * USDC);
            assertEq(decrypt(bobSlip.encryptedBonus, address(payroll), bob.key), 0);
            assertEq(decrypt(bobSlip.encryptedDeduction, address(payroll), bob.key), 100 * USDC);
            assertEq(decrypt(bobSlip.encryptedNetAmount, address(payroll), bob.key), 3_400 * USDC);
            assertEq(decrypt(cusdc.confidentialBalanceOf(bob.addr), address(cusdc), bob.key), 3_400 * USDC);
        }

        // 9. Alice performs 2-step unwrap to public USDCMock (3,000 cUSDCMock -> 3,000 USDCMock)
        assertEq(decrypt(cusdc.confidentialBalanceOf(alice.addr), address(cusdc), alice.key), 5_300 * USDC);
        (externalEuint64 encUnwrap, bytes memory unwrapProof) =
            encryptUint64(3_000 * USDC, address(cusdc), alice.addr);

        vm.recordLogs();
        vm.prank(alice.addr);
        bytes32 reqId = cusdc.unwrap(alice.addr, alice.addr, encUnwrap, unwrapProof);

        euint64 burntHandle = cusdc.unwrapAmount(reqId);
        (uint64 clearUnwrap, bytes memory decryptionProof) = decryptPublicWithSignatures(burntHandle);
        assertEq(clearUnwrap, 3_000 * USDC);

        cusdc.finalizeUnwrap(reqId, clearUnwrap, decryptionProof);

        assertEq(usdc.balanceOf(alice.addr), 3_000 * USDC);
        assertEq(decrypt(cusdc.confidentialBalanceOf(alice.addr), address(cusdc), alice.key), 2_300 * USDC);
    }

    function test_oneTxDepositViaTransferAndCall() public {
        _mintAndWrap(admin.addr, 5_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "OneTx Org", address(0));

        (externalEuint64 encAmt, bytes memory proof) = encryptUint64(4_000 * USDC, address(cusdc), admin.addr);
        vm.prank(admin.addr);
        cusdc.confidentialTransferAndCall(address(payroll), encAmt, proof, abi.encode(orgId));

        (,,,,,, euint64 vaultBal,) = payroll.getOrganization(orgId);
        assertEq(decrypt(vaultBal, address(payroll), admin.key), 4_000 * USDC);
        assertEq(decrypt(cusdc.confidentialBalanceOf(admin.addr), address(cusdc), admin.key), 1_000 * USDC);
    }

    function test_withdrawConfidentialPartialAndOverdraft() public {
        _mintAndWrap(admin.addr, 5_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "Withdraw Org", address(0));
        _deposit(admin.addr, orgId, 5_000 * USDC);

        // Partial withdraw: 2,000
        (externalEuint64 encW1, bytes memory proof1) = encryptUint64(2_000 * USDC, address(payroll), admin.addr);
        vm.prank(admin.addr);
        payroll.withdrawConfidential(orgId, encW1, proof1);

        (,,,,,, euint64 vaultBal1,) = payroll.getOrganization(orgId);
        assertEq(decrypt(vaultBal1, address(payroll), admin.key), 3_000 * USDC);
        assertEq(decrypt(cusdc.confidentialBalanceOf(admin.addr), address(cusdc), admin.key), 2_000 * USDC);

        // Overdraft withdraw: 4,000 (> 3,000) -> does NOT revert, transfers 0
        (externalEuint64 encW2, bytes memory proof2) = encryptUint64(4_000 * USDC, address(payroll), admin.addr);
        vm.prank(admin.addr);
        payroll.withdrawConfidential(orgId, encW2, proof2);

        (,,,,,, euint64 vaultBal2,) = payroll.getOrganization(orgId);
        assertEq(decrypt(vaultBal2, address(payroll), admin.key), 3_000 * USDC);
        assertEq(decrypt(cusdc.confidentialBalanceOf(admin.addr), address(cusdc), admin.key), 2_000 * USDC);
    }

    // -------------------------------------------------------------------------
    // Security & ACL Negative Tests
    // -------------------------------------------------------------------------

    function test_aclIsolationAcrossRoles() public {
        _mintAndWrap(admin.addr, 10_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "ACL Org", auditorA.addr);
        _deposit(admin.addr, orgId, 10_000 * USDC);

        _upsertEmployee(admin.addr, orgId, alice.addr, 4_000 * USDC);
        _upsertEmployee(admin.addr, orgId, bob.addr, 3_000 * USDC);
        uint256 periodId = _runTwoEmployeePayroll(
            TwoEmpParams({
                orgAdmin: admin.addr,
                orgId: orgId,
                label: "P1",
                emp1: alice.addr,
                bonus1: 200 * USDC,
                ded1: 0,
                emp2: bob.addr,
                bonus2: 100 * USDC,
                ded2: 50 * USDC
            })
        );

        (,,,,,, euint64 vaultBal, euint64 allTimeTotal) = payroll.getOrganization(orgId);
        (,,,, euint64 periodTotal) = payroll.getPeriodSummary(orgId, periodId);
        (,, euint64 aliceBase,,) = payroll.getEmployee(orgId, alice.addr);
        SlipSealPayroll.Payslip memory aliceSlip = payroll.getPayslip(orgId, periodId, alice.addr);

        // Employee Bob CANNOT decrypt Alice's base salary or payslip
        _assertCannotDecrypt(aliceBase, bob.addr, bob.key);
        _assertCannotDecrypt(aliceSlip.encryptedGross, bob.addr, bob.key);
        _assertCannotDecrypt(aliceSlip.encryptedBonus, bob.addr, bob.key);
        _assertCannotDecrypt(aliceSlip.encryptedDeduction, bob.addr, bob.key);
        _assertCannotDecrypt(aliceSlip.encryptedNetAmount, bob.addr, bob.key);
        _assertCannotDecrypt(vaultBal, bob.addr, bob.key);

        // Auditor CANNOT decrypt Alice's base salary, payslip, vault balance, or allTimeTotal
        _assertCannotDecrypt(aliceBase, auditorA.addr, auditorA.key);
        _assertCannotDecrypt(aliceSlip.encryptedGross, auditorA.addr, auditorA.key);
        _assertCannotDecrypt(aliceSlip.encryptedBonus, auditorA.addr, auditorA.key);
        _assertCannotDecrypt(aliceSlip.encryptedDeduction, auditorA.addr, auditorA.key);
        _assertCannotDecrypt(aliceSlip.encryptedNetAmount, auditorA.addr, auditorA.key);
        _assertCannotDecrypt(vaultBal, auditorA.addr, auditorA.key);
        _assertCannotDecrypt(allTimeTotal, auditorA.addr, auditorA.key);

        // Stranger CANNOT decrypt anything including periodTotal
        _assertCannotDecrypt(vaultBal, stranger.addr, stranger.key);
        _assertCannotDecrypt(allTimeTotal, stranger.addr, stranger.key);
        _assertCannotDecrypt(periodTotal, stranger.addr, stranger.key);
        _assertCannotDecrypt(aliceBase, stranger.addr, stranger.key);
        _assertCannotDecrypt(aliceSlip.encryptedNetAmount, stranger.addr, stranger.key);
    }

    function test_auditorRotationAndExplicitHistoricalGrant() public {
        _mintAndWrap(admin.addr, 20_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "AuditRotate Org", auditorA.addr);
        _deposit(admin.addr, orgId, 20_000 * USDC);
        _upsertEmployee(admin.addr, orgId, alice.addr, 2_000 * USDC);

        // Period 1 under auditorA
        uint256 p1 = _runOneEmployeePayroll(admin.addr, orgId, "P1", alice.addr, 0, 0);

        // Rotate auditorA -> auditorB
        vm.prank(admin.addr);
        payroll.setAuditor(orgId, auditorB.addr);
        assertEq(payroll.getAuditorOrgIds(auditorA.addr).length, 0);
        assertEq(payroll.getAuditorOrgIds(auditorB.addr).length, 1);
        assertEq(payroll.getAuditorOrgIds(auditorB.addr)[0], orgId);

        // Period 2 under auditorB
        uint256 p2 = _runOneEmployeePayroll(admin.addr, orgId, "P2", alice.addr, 500 * USDC, 0);

        (,,,, euint64 p1Total) = payroll.getPeriodSummary(orgId, p1);
        (,,,, euint64 p2Total) = payroll.getPeriodSummary(orgId, p2);
        (,,,,,,, euint64 allTimeTotal) = payroll.getOrganization(orgId);

        // auditorA can decrypt P1, CANNOT decrypt P2
        assertEq(decrypt(p1Total, address(payroll), auditorA.key), 2_000 * USDC);
        _assertCannotDecrypt(p2Total, auditorA.addr, auditorA.key);

        // auditorB can decrypt P2, CANNOT decrypt P1 or allTimeTotal (cannot infer P1 by subtraction)
        assertEq(decrypt(p2Total, address(payroll), auditorB.key), 2_500 * USDC);
        _assertCannotDecrypt(p1Total, auditorB.addr, auditorB.key);
        _assertCannotDecrypt(allTimeTotal, auditorB.addr, auditorB.key);

        // Admin explicitly grants auditorB access to P1
        vm.prank(admin.addr);
        payroll.grantAuditorPeriodAccess(orgId, p1);
        assertEq(decrypt(p1Total, address(payroll), auditorB.key), 2_000 * USDC);

        // Individual payslip still stays hidden from auditorB
        SlipSealPayroll.Payslip memory slip1 = payroll.getPayslip(orgId, p1, alice.addr);
        _assertCannotDecrypt(slip1.encryptedNetAmount, auditorB.addr, auditorB.key);

        // Removing auditor sets list empty and denies future periods
        vm.prank(admin.addr);
        payroll.setAuditor(orgId, address(0));
        assertEq(payroll.getAuditorOrgIds(auditorB.addr).length, 0);

        uint256 p3 = _runOneEmployeePayroll(admin.addr, orgId, "P3", alice.addr, 0, 0);
        (,,,, euint64 p3Total) = payroll.getPeriodSummary(orgId, p3);
        _assertCannotDecrypt(p3Total, auditorB.addr, auditorB.key);
        assertEq(decrypt(p3Total, address(payroll), admin.key), 2_000 * USDC);
    }

    function test_nonAdminRejectedEverywhere() public {
        uint256 orgId = _registerOrg(admin.addr, "AdminOnly Org", auditorA.addr);
        _upsertEmployee(admin.addr, orgId, alice.addr, 1_000 * USDC);
        uint256 p1 = _runOneEmployeePayroll(admin.addr, orgId, "P1", alice.addr, 0, 0);

        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.setAuditor(orgId, stranger.addr);

        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.grantAuditorPeriodAccess(orgId, p1);

        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.setEmployeeActive(orgId, alice.addr, false);

        (externalEuint64 enc1, bytes memory proof1) = encryptUint64(100 * USDC, address(payroll), stranger.addr);
        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.upsertEmployee(orgId, bob.addr, enc1, proof1);

        (externalEuint64 enc2, bytes memory proof2) = encryptUint64(100 * USDC, address(payroll), stranger.addr);
        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.depositConfidential(orgId, enc2, proof2);

        (externalEuint64 enc3, bytes memory proof3) = encryptUint64(100 * USDC, address(payroll), stranger.addr);
        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.withdrawConfidential(orgId, enc3, proof3);

        EncryptedInput memory encRun = encryptValues(tvUint64(0), tvUint64(0), address(payroll), stranger.addr);
        address[] memory rec = new address[](1);
        rec[0] = alice.addr;
        externalEuint64[] memory b = new externalEuint64[](1);
        b[0] = encRun.externalEuint64At(0);
        externalEuint64[] memory d = new externalEuint64[](1);
        d[0] = encRun.externalEuint64At(1);

        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedAdmin.selector, orgId, stranger.addr));
        payroll.runPayroll(orgId, "Hack", rec, b, d, encRun.inputProof());
    }

    // -------------------------------------------------------------------------
    // No-Leakage FHE Arithmetic & Edge Cases
    // -------------------------------------------------------------------------

    function test_insufficientVaultDoesNotRevertAndPaysZero() public {
        _mintAndWrap(admin.addr, 4_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "PartialVault Org", auditorA.addr);
        _deposit(admin.addr, orgId, 4_000 * USDC);

        _upsertEmployee(admin.addr, orgId, alice.addr, 3_000 * USDC);
        _upsertEmployee(admin.addr, orgId, bob.addr, 2_500 * USDC);

        // Alice takes 3,000 (vault left: 1,000). Bob needs 2,500 (> 1,000) -> paid 0 without revert!
        uint256 periodId = _runTwoEmployeePayroll(
            TwoEmpParams({
                orgAdmin: admin.addr,
                orgId: orgId,
                label: "Shortfall",
                emp1: alice.addr,
                bonus1: 0,
                ded1: 0,
                emp2: bob.addr,
                bonus2: 0,
                ded2: 0
            })
        );

        SlipSealPayroll.Payslip memory aliceSlip = payroll.getPayslip(orgId, periodId, alice.addr);
        SlipSealPayroll.Payslip memory bobSlip = payroll.getPayslip(orgId, periodId, bob.addr);
        (,,,, euint64 periodTotal) = payroll.getPeriodSummary(orgId, periodId);
        (,,,,,, euint64 vaultBal,) = payroll.getOrganization(orgId);

        assertEq(decrypt(aliceSlip.encryptedNetAmount, address(payroll), alice.key), 3_000 * USDC);
        assertEq(decrypt(bobSlip.encryptedNetAmount, address(payroll), bob.key), 0);
        assertEq(decrypt(bobSlip.encryptedGross, address(payroll), bob.key), 2_500 * USDC);
        assertEq(decrypt(periodTotal, address(payroll), auditorA.key), 3_000 * USDC);
        assertEq(decrypt(vaultBal, address(payroll), admin.key), 1_000 * USDC);
        assertEq(decrypt(cusdc.confidentialBalanceOf(alice.addr), address(cusdc), alice.key), 3_000 * USDC);
        assertEq(decrypt(cusdc.confidentialBalanceOf(bob.addr), address(cusdc), bob.key), 0);
    }

    function test_deductionClampedAndBonusOverflowGuarded() public {
        _mintAndWrap(admin.addr, 10_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "Bounds Org", auditorA.addr);
        _deposit(admin.addr, orgId, 10_000 * USDC);

        _upsertEmployee(admin.addr, orgId, alice.addr, 1_000 * USDC);
        _upsertEmployee(admin.addr, orgId, bob.addr, 2_000 * USDC);

        // Alice: deduction 5,000 > gross 1,000 -> appliedDeduction=1,000, net=0 (no underflow)
        // Bob:   bonus type(uint64).max -> overflows base+bonus -> appliedBonus=0, gross=2,000, net=2,000
        uint256 periodId = _runTwoEmployeePayroll(
            TwoEmpParams({
                orgAdmin: admin.addr,
                orgId: orgId,
                label: "BoundsTest",
                emp1: alice.addr,
                bonus1: 0,
                ded1: 5_000 * USDC,
                emp2: bob.addr,
                bonus2: type(uint64).max,
                ded2: 0
            })
        );

        SlipSealPayroll.Payslip memory aliceSlip = payroll.getPayslip(orgId, periodId, alice.addr);
        assertEq(decrypt(aliceSlip.encryptedDeduction, address(payroll), alice.key), 1_000 * USDC);
        assertEq(decrypt(aliceSlip.encryptedNetAmount, address(payroll), alice.key), 0);

        SlipSealPayroll.Payslip memory bobSlip = payroll.getPayslip(orgId, periodId, bob.addr);
        assertEq(decrypt(bobSlip.encryptedBonus, address(payroll), bob.key), 0);
        assertEq(decrypt(bobSlip.encryptedGross, address(payroll), bob.key), 2_000 * USDC);
        assertEq(decrypt(bobSlip.encryptedNetAmount, address(payroll), bob.key), 2_000 * USDC);
    }

    function test_depositWithInsufficientWalletCreditsZero() public {
        // Admin has only 100 cUSDC but tries to deposit 5,000
        _mintAndWrap(admin.addr, 100 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "NoInflate Org", address(0));
        _deposit(admin.addr, orgId, 5_000 * USDC);

        (,,,,,, euint64 vaultBal,) = payroll.getOrganization(orgId);
        assertEq(decrypt(vaultBal, address(payroll), admin.key), 0);
        assertEq(decrypt(cusdc.confidentialBalanceOf(admin.addr), address(cusdc), admin.key), 100 * USDC);
    }

    function test_multiOrgVaultIsolation() public {
        _mintAndWrap(admin.addr, 10_000 * USDC);
        _mintAndWrap(admin2.addr, 100 * USDC);

        uint256 org1 = _registerOrg(admin.addr, "Org One", address(0));
        uint256 org2 = _registerOrg(admin2.addr, "Org Two", address(0));

        _deposit(admin.addr, org1, 10_000 * USDC);
        _deposit(admin2.addr, org2, 100 * USDC);

        _upsertEmployee(admin2.addr, org2, bob.addr, 500 * USDC);
        uint256 p = _runOneEmployeePayroll(admin2.addr, org2, "TryDrain", bob.addr, 0, 0);

        // Org2 cannot touch Org1's funds -> bob gets 0, Org1 vault remains 10,000
        SlipSealPayroll.Payslip memory bobSlip = payroll.getPayslip(org2, p, bob.addr);
        assertEq(decrypt(bobSlip.encryptedNetAmount, address(payroll), bob.key), 0);

        (,,,,,, euint64 org1Bal,) = payroll.getOrganization(org1);
        (,,,,,, euint64 org2Bal,) = payroll.getOrganization(org2);
        assertEq(decrypt(org1Bal, address(payroll), admin.key), 10_000 * USDC);
        assertEq(decrypt(org2Bal, address(payroll), admin2.key), 100 * USDC);
    }

    function test_updateSalaryAndDeactivateEmployee() public {
        _mintAndWrap(admin.addr, 10_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "Update Org", address(0));
        _deposit(admin.addr, orgId, 10_000 * USDC);

        _upsertEmployee(admin.addr, orgId, alice.addr, 1_000 * USDC);
        uint256 p1 = _runOneEmployeePayroll(admin.addr, orgId, "Month 1", alice.addr, 0, 0);

        // Raise salary to 2,500
        _upsertEmployee(admin.addr, orgId, alice.addr, 2_500 * USDC);
        uint256 p2 = _runOneEmployeePayroll(admin.addr, orgId, "Month 2", alice.addr, 0, 0);

        // Old payslip untouched; new payslip reflects raise
        assertEq(decrypt(payroll.getPayslip(orgId, p1, alice.addr).encryptedNetAmount, address(payroll), alice.key), 1_000 * USDC);
        assertEq(decrypt(payroll.getPayslip(orgId, p2, alice.addr).encryptedNetAmount, address(payroll), alice.key), 2_500 * USDC);

        // Deactivate Alice -> runPayroll reverts
        vm.prank(admin.addr);
        payroll.setEmployeeActive(orgId, alice.addr, false);

        EncryptedInput memory enc = encryptValues(tvUint64(0), tvUint64(0), address(payroll), admin.addr);
        address[] memory rec = new address[](1);
        rec[0] = alice.addr;
        externalEuint64[] memory b = new externalEuint64[](1);
        b[0] = enc.externalEuint64At(0);
        externalEuint64[] memory d = new externalEuint64[](1);
        d[0] = enc.externalEuint64At(1);

        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.EmployeeNotActive.selector, orgId, alice.addr));
        payroll.runPayroll(orgId, "Month 3", rec, b, d, enc.inputProof());
    }

    // -------------------------------------------------------------------------
    // Input Validation, Callback Guards & Event Privacy
    // -------------------------------------------------------------------------

    function test_validationAndCallbackGuards() public {
        // Constructor guards (use low-level or helper so Foundry doesn't stop on CREATE expectRevert)
        try new SlipSealPayroll(address(0)) {
            fail("expected InvalidTokenAddress for zero address");
        } catch (bytes memory err) {
            assertEq(bytes4(err), SlipSealPayroll.InvalidTokenAddress.selector);
        }
        try new SlipSealPayroll(stranger.addr) {
            fail("expected InvalidTokenAddress for EOA");
        } catch (bytes memory err) {
            assertEq(bytes4(err), SlipSealPayroll.InvalidTokenAddress.selector);
        }

        // Name length guards
        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.InvalidNameLength.selector, 0));
        payroll.registerOrganization("", address(0));

        uint256 orgId = _registerOrg(admin.addr, "Valid Org", address(0));

        // Invalid employee addresses
        (externalEuint64 enc, bytes memory proof) = encryptUint64(100 * USDC, address(payroll), admin.addr);
        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.InvalidEmployeeAddress.selector, address(0)));
        payroll.upsertEmployee(orgId, address(0), enc, proof);

        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.InvalidEmployeeAddress.selector, address(payroll)));
        payroll.upsertEmployee(orgId, address(payroll), enc, proof);

        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.InvalidEmployeeAddress.selector, address(cusdc)));
        payroll.upsertEmployee(orgId, address(cusdc), enc, proof);

        // Unregistered employee status update & grant auditor checks
        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.EmployeeNotFound.selector, orgId, stranger.addr));
        payroll.setEmployeeActive(orgId, stranger.addr, false);

        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.AuditorNotSet.selector, orgId));
        payroll.grantAuditorPeriodAccess(orgId, 1);

        vm.prank(admin.addr);
        payroll.setAuditor(orgId, auditorA.addr);
        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.PeriodNotFound.selector, orgId, 99));
        payroll.grantAuditorPeriodAccess(orgId, 99);

        // Duplicate recipient & empty batch & mismatch
        _upsertEmployee(admin.addr, orgId, alice.addr, 1_000 * USDC);

        EncryptedInput memory encDup = encryptValues(
            tvUint64(0), tvUint64(0), tvUint64(0), tvUint64(0), address(payroll), admin.addr
        );
        address[] memory dupRec = new address[](2);
        dupRec[0] = alice.addr;
        dupRec[1] = alice.addr;
        externalEuint64[] memory dupB = new externalEuint64[](2);
        dupB[0] = encDup.externalEuint64At(0);
        dupB[1] = encDup.externalEuint64At(2);
        externalEuint64[] memory dupD = new externalEuint64[](2);
        dupD[0] = encDup.externalEuint64At(1);
        dupD[1] = encDup.externalEuint64At(3);

        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.DuplicateRecipientInPeriod.selector, alice.addr, 1));
        payroll.runPayroll(orgId, "Dup", dupRec, dupB, dupD, encDup.inputProof());

        vm.prank(admin.addr);
        vm.expectRevert(SlipSealPayroll.EmptyBatch.selector);
        payroll.runPayroll(
            orgId, "Empty", new address[](0), new externalEuint64[](0), new externalEuint64[](0), hex""
        );

        vm.prank(admin.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.ArrayLengthMismatch.selector));
        payroll.runPayroll(orgId, "Mismatch", dupRec, new externalEuint64[](1), dupD, encDup.inputProof());

        // Callback caller guard
        vm.prank(stranger.addr);
        vm.expectRevert(abi.encodeWithSelector(SlipSealPayroll.UnauthorizedTokenCallback.selector, stranger.addr));
        payroll.onConfidentialTransferReceived(stranger.addr, stranger.addr, euint64.wrap(bytes32(0)), abi.encode(orgId));
    }

    function test_eventsEmitCiphertextHandlesNotPlaintext() public {
        _mintAndWrap(admin.addr, 5_000 * USDC);
        uint256 orgId = _registerOrg(admin.addr, "EventPrivacy Org", auditorA.addr);
        _deposit(admin.addr, orgId, 5_000 * USDC);

        uint64 secretSalary = 4_321 * USDC;
        _upsertEmployee(admin.addr, orgId, alice.addr, secretSalary);

        vm.recordLogs();
        uint256 periodId = _runOneEmployeePayroll(admin.addr, orgId, "Jan 2027", alice.addr, 0, 0);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        bytes32 payslipSig = keccak256("PayslipRecorded(uint256,uint256,address,bytes32)");
        bytes32 payrollSig = keccak256("PayrollExecuted(uint256,uint256,uint256,string,bytes32,uint256)");
        bool sawPayslip;
        bool sawPayroll;

        SlipSealPayroll.Payslip memory slip = payroll.getPayslip(orgId, periodId, alice.addr);
        (,,,, euint64 periodTotal) = payroll.getPeriodSummary(orgId, periodId);

        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].emitter != address(payroll)) continue;
            if (logs[i].topics[0] == payslipSig) {
                sawPayslip = true;
                bytes32 emittedHandle = abi.decode(logs[i].data, (bytes32));
                assertEq(emittedHandle, euint64.unwrap(slip.encryptedNetAmount));
                assertTrue(uint256(emittedHandle) != secretSalary);
            } else if (logs[i].topics[0] == payrollSig) {
                sawPayroll = true;
                (, , bytes32 emittedTotalHandle, ) = abi.decode(logs[i].data, (uint256, string, bytes32, uint256));
                assertEq(emittedTotalHandle, euint64.unwrap(periodTotal));
                assertTrue(uint256(emittedTotalHandle) != secretSalary);
            }
        }

        assertTrue(sawPayslip, "missing PayslipRecorded event");
        assertTrue(sawPayroll, "missing PayrollExecuted event");
    }
}
