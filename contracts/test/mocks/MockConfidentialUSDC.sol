// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialUSDC} from "../../src/interfaces/IConfidentialUSDC.sol";
import {IUSDCMock} from "../../src/interfaces/IUSDCMock.sol";
import {IERC7984Receiver} from "../../src/interfaces/IERC7984Receiver.sol";

/// @title MockConfidentialUSDC
/// @notice Local FHEVM mock mirroring the verified ConfidentialWrapper (ERC-7984 + ERC20Wrapper) on BSC Testnet.
contract MockConfidentialUSDC is IConfidentialUSDC {
    error ERC7984UnauthorizedSpender(address holder, address spender);
    error ERC7984UnauthorizedUseOfEncryptedAmount(euint64 amount, address user);
    error InvalidUnwrapRequest(bytes32 unwrapRequestId);

    string public constant name = "Confidential USDC (Mock)";
    string public constant symbol = "cUSDCMock";
    uint8 public constant decimals = 6;
    uint256 public constant rate = 1;

    IUSDCMock private immutable _underlying;

    euint64 private _totalSupply;
    mapping(address => euint64) private _balances;
    mapping(address holder => mapping(address spender => uint48 until)) private _operators;
    mapping(bytes32 requestId => address receiver) private _unwrapReceivers;
    mapping(bytes32 requestId => euint64 amount) private _unwrapAmounts;
    uint256 private _unwrapNonce;

    constructor(address underlying_) {
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());
        _underlying = IUSDCMock(underlying_);
    }

    function confidentialProtocolId() external view returns (uint256) {
        return ZamaConfig.getConfidentialProtocolId();
    }

    function underlying() external view returns (address) {
        return address(_underlying);
    }

    function paused() external pure returns (bool) {
        return false;
    }

    function isBlocked(address) external pure returns (bool) {
        return false;
    }

    function confidentialTotalSupply() external view returns (euint64) {
        return _totalSupply;
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return holder == spender || block.timestamp <= _operators[holder][spender];
    }

    function setOperator(address operator, uint48 until) external {
        _operators[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    function wrap(address to, uint256 amount) external returns (euint64) {
        require(_underlying.transferFrom(msg.sender, address(this), amount), "MockcUSDC: wrap transfer failed");
        euint64 encAmount = FHE.asEuint64(uint64(amount));
        euint64 wrapped = _update(address(0), to, encAmount);
        FHE.allowTransient(wrapped, msg.sender);
        emit Wrap(to, amount, wrapped);
        return wrapped;
    }

    function unwrap(address from, address to, euint64 amount) external returns (bytes32) {
        require(FHE.isAllowed(amount, msg.sender), ERC7984UnauthorizedUseOfEncryptedAmount(amount, msg.sender));
        return _unwrap(from, to, amount);
    }

    function unwrap(address from, address to, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        returns (bytes32)
    {
        return _unwrap(from, to, FHE.fromExternal(encryptedAmount, inputProof));
    }

    function finalizeUnwrap(bytes32 unwrapRequestId, uint64 unwrapAmountCleartext, bytes calldata decryptionProof)
        external
    {
        address to = _unwrapReceivers[unwrapRequestId];
        require(to != address(0), InvalidUnwrapRequest(unwrapRequestId));
        euint64 unwrapAmt = _unwrapAmounts[unwrapRequestId];
        delete _unwrapReceivers[unwrapRequestId];
        _unwrapAmounts[unwrapRequestId] = euint64.wrap(bytes32(0));

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = euint64.unwrap(unwrapAmt);
        FHE.checkSignatures(handles, abi.encode(unwrapAmountCleartext), decryptionProof);

        require(_underlying.transfer(to, unwrapAmountCleartext), "MockcUSDC: unwrap transfer failed");
        emit UnwrapFinalized(to, unwrapRequestId, unwrapAmt, unwrapAmountCleartext);
    }

    function confidentialTransfer(address to, euint64 amount) external returns (euint64) {
        require(FHE.isAllowed(amount, msg.sender), ERC7984UnauthorizedUseOfEncryptedAmount(amount, msg.sender));
        return _update(msg.sender, to, amount);
    }

    function confidentialTransfer(address to, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        returns (euint64)
    {
        return _update(msg.sender, to, FHE.fromExternal(encryptedAmount, inputProof));
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 transferred) {
        require(FHE.isAllowed(amount, msg.sender), ERC7984UnauthorizedUseOfEncryptedAmount(amount, msg.sender));
        require(isOperator(from, msg.sender), ERC7984UnauthorizedSpender(from, msg.sender));
        transferred = _update(from, to, amount);
        FHE.allowTransient(transferred, msg.sender);
    }

    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred) {
        require(isOperator(from, msg.sender), ERC7984UnauthorizedSpender(from, msg.sender));
        transferred = _update(from, to, FHE.fromExternal(encryptedAmount, inputProof));
        FHE.allowTransient(transferred, msg.sender);
    }

    function confidentialTransferAndCall(address to, euint64 amount, bytes calldata data)
        external
        returns (euint64 transferred)
    {
        require(FHE.isAllowed(amount, msg.sender), ERC7984UnauthorizedUseOfEncryptedAmount(amount, msg.sender));
        transferred = _transferAndCall(msg.sender, to, amount, data);
        FHE.allowTransient(transferred, msg.sender);
    }

    function confidentialTransferAndCall(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        bytes calldata data
    ) external returns (euint64 transferred) {
        transferred = _transferAndCall(msg.sender, to, FHE.fromExternal(encryptedAmount, inputProof), data);
        FHE.allowTransient(transferred, msg.sender);
    }

    function confidentialTransferFromAndCall(address from, address to, euint64 amount, bytes calldata data)
        external
        returns (euint64 transferred)
    {
        require(FHE.isAllowed(amount, msg.sender), ERC7984UnauthorizedUseOfEncryptedAmount(amount, msg.sender));
        require(isOperator(from, msg.sender), ERC7984UnauthorizedSpender(from, msg.sender));
        transferred = _transferAndCall(from, to, amount, data);
        FHE.allowTransient(transferred, msg.sender);
    }

    function confidentialTransferFromAndCall(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        bytes calldata data
    ) external returns (euint64 transferred) {
        require(isOperator(from, msg.sender), ERC7984UnauthorizedSpender(from, msg.sender));
        transferred = _transferAndCall(from, to, FHE.fromExternal(encryptedAmount, inputProof), data);
        FHE.allowTransient(transferred, msg.sender);
    }

    function unwrapReceiver(bytes32 requestId) external view returns (address) {
        return _unwrapReceivers[requestId];
    }

    function unwrapAmount(bytes32 requestId) external view returns (euint64) {
        return _unwrapAmounts[requestId];
    }

    function _unwrap(address from, address to, euint64 amount) internal returns (bytes32 requestId) {
        require(isOperator(from, msg.sender), ERC7984UnauthorizedSpender(from, msg.sender));
        euint64 burnt = _update(from, address(0), amount);
        FHE.makePubliclyDecryptable(burnt);

        requestId = keccak256(abi.encode(from, to, ++_unwrapNonce, block.timestamp));
        _unwrapReceivers[requestId] = to;
        _unwrapAmounts[requestId] = burnt;

        emit UnwrapRequested(to, requestId, burnt);
    }

    function _transferAndCall(address from, address to, euint64 amount, bytes calldata data)
        internal
        returns (euint64 transferred)
    {
        euint64 sent = _update(from, to, amount);
        if (to.code.length > 0) {
            ebool success = IERC7984Receiver(to).onConfidentialTransferReceived(msg.sender, from, sent, data);
            euint64 refund = _update(to, from, FHE.select(success, FHE.asEuint64(0), sent));
            transferred = FHE.sub(sent, refund);
        } else {
            transferred = sent;
        }
    }

    function _update(address from, address to, euint64 amount) internal returns (euint64 transferred) {
        euint64 zero = FHE.asEuint64(0);
        ebool success;

        if (from == address(0)) {
            euint64 curSupply = FHE.isInitialized(_totalSupply) ? _totalSupply : zero;
            euint64 nextSupply = FHE.add(curSupply, amount);
            success = FHE.ge(nextSupply, curSupply);
            _totalSupply = FHE.select(success, nextSupply, curSupply);
            FHE.allowThis(_totalSupply);
        } else {
            euint64 fromBal = FHE.isInitialized(_balances[from]) ? _balances[from] : zero;
            success = FHE.le(amount, fromBal);
            euint64 nextFromBal = FHE.select(success, FHE.sub(fromBal, amount), fromBal);
            _balances[from] = nextFromBal;
            FHE.allowThis(nextFromBal);
            FHE.allow(nextFromBal, from);
        }

        transferred = FHE.select(success, amount, zero);

        if (to == address(0)) {
            _totalSupply = FHE.sub(_totalSupply, transferred);
            FHE.allowThis(_totalSupply);
        } else {
            euint64 toBal = FHE.isInitialized(_balances[to]) ? _balances[to] : zero;
            euint64 nextToBal = FHE.add(toBal, transferred);
            _balances[to] = nextToBal;
            FHE.allowThis(nextToBal);
            FHE.allow(nextToBal, to);
        }

        if (from != address(0)) FHE.allow(transferred, from);
        if (to != address(0)) FHE.allow(transferred, to);
        FHE.allowThis(transferred);
        emit ConfidentialTransfer(from, to, transferred);
    }
}
