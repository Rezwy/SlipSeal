// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title BscTestnetAddresses
/// @notice Canonical Zama FHEVM and reference mock token addresses on BNB Smart Chain Testnet (Chain ID 97).
library BscTestnetAddresses {
    uint256 internal constant CHAIN_ID = 97;

    // Reference tokens & registry (Zama track on BSC Testnet)
    address internal constant USDC_MOCK = 0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC;
    address internal constant CUSDC_MOCK = 0xbD875FBC6048461f703691793049Da082CeF9e78;
    address internal constant CONFIDENTIAL_TOKEN_REGISTRY = 0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43;

    // Zama FHEVM Host Contracts on BSC Testnet
    address internal constant ZAMA_ACL = 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36;
    address internal constant ZAMA_COPROCESSOR = 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08;
    address internal constant ZAMA_INPUT_VERIFIER = 0xDd378841F0125656b97818d9d371e1027Df4c424;
    address internal constant ZAMA_KMS_VERIFIER = 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB;
    address internal constant ZAMA_PROTOCOL_CONFIG = 0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED;
}
