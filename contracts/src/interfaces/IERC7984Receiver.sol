// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ebool, euint64} from "encrypted-types/EncryptedTypes.sol";

/// @title IERC7984Receiver
/// @notice Interface for contracts accepting ERC-7984 confidentialTransferAndCall callbacks.
interface IERC7984Receiver {
    /// @notice Called after an ERC-7984 transfer to this contract.
    /// @dev Must grant transient ACL allowance on the returned ebool to the calling token contract.
    function onConfidentialTransferReceived(address operator, address from, euint64 amount, bytes calldata data)
        external
        returns (ebool);
}
