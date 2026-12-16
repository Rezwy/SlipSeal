// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";

/// @title IConfidentialUSDC
/// @notice Interface matching the verified ConfidentialWrapper (ERC-7984 + ERC20Wrapper) deployed as cUSDCMock on BSC Testnet.
interface IConfidentialUSDC {
    event Wrap(address indexed to, uint256 roundedAmount, euint64 encryptedWrappedAmount);
    event UnwrapRequested(address indexed receiver, bytes32 unwrapRequestId, euint64 amount);
    event UnwrapFinalized(
        address indexed receiver, bytes32 unwrapRequestId, euint64 encryptedAmount, uint64 cleartextAmount
    );
    event ConfidentialTransfer(address indexed from, address indexed to, euint64 indexed amount);
    event OperatorSet(address indexed holder, address indexed operator, uint48 until);

    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function decimals() external view returns (uint8);
    function underlying() external view returns (address);
    function rate() external view returns (uint256);
    function paused() external view returns (bool);
    function isBlocked(address user) external view returns (bool);
    function confidentialProtocolId() external view returns (uint256);

    function confidentialTotalSupply() external view returns (euint64);
    function confidentialBalanceOf(address account) external view returns (euint64);

    function isOperator(address holder, address spender) external view returns (bool);
    function setOperator(address operator, uint48 until) external;

    function wrap(address to, uint256 amount) external returns (euint64);
    function unwrap(address from, address to, euint64 amount) external returns (bytes32);
    function unwrap(address from, address to, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        returns (bytes32);
    function finalizeUnwrap(bytes32 unwrapRequestId, uint64 unwrapAmountCleartext, bytes calldata decryptionProof)
        external;

    function confidentialTransfer(address to, euint64 amount) external returns (euint64);
    function confidentialTransfer(address to, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        returns (euint64);
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 transferred);
    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred);

    function confidentialTransferAndCall(address to, euint64 amount, bytes calldata data)
        external
        returns (euint64 transferred);
    function confidentialTransferAndCall(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        bytes calldata data
    ) external returns (euint64 transferred);
    function confidentialTransferFromAndCall(address from, address to, euint64 amount, bytes calldata data)
        external
        returns (euint64 transferred);
    function confidentialTransferFromAndCall(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        bytes calldata data
    ) external returns (euint64 transferred);
}
