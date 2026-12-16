// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {BscTestnetAddresses} from "../src/BscTestnetAddresses.sol";
import {IUSDCMock} from "../src/interfaces/IUSDCMock.sol";
import {IConfidentialUSDC} from "../src/interfaces/IConfidentialUSDC.sol";
import {IConfidentialTokenRegistry} from "../src/interfaces/IConfidentialTokenRegistry.sol";

/// @title CheckBscTestnet
/// @notice Read-only Foundry script to verify Zama host contracts and reference mock tokens on BSC Testnet (chainId 97).
contract CheckBscTestnet is Script {
    function run() external view {
        require(block.chainid == BscTestnetAddresses.CHAIN_ID, "Expected BSC Testnet (chainId 97)");

        IUSDCMock usdc = IUSDCMock(BscTestnetAddresses.USDC_MOCK);
        IConfidentialUSDC cusdc = IConfidentialUSDC(BscTestnetAddresses.CUSDC_MOCK);
        IConfidentialTokenRegistry registry =
            IConfidentialTokenRegistry(BscTestnetAddresses.CONFIDENTIAL_TOKEN_REGISTRY);

        console2.log("=== BSC Testnet Contract Verification ===");
        console2.log("Chain ID:", block.chainid);
        console2.log("Block Number:", block.number);

        // Verify USDCMock
        require(address(usdc).code.length > 0, "USDCMock has no code");
        console2.log("USDCMock:", address(usdc));
        console2.log("  name:", usdc.name());
        console2.log("  symbol:", usdc.symbol());
        console2.log("  decimals:", usdc.decimals());
        console2.log("  totalSupply:", usdc.totalSupply());

        // Verify cUSDCMock
        require(address(cusdc).code.length > 0, "cUSDCMock has no code");
        require(cusdc.underlying() == address(usdc), "cUSDCMock underlying mismatch");
        require(!cusdc.paused(), "cUSDCMock is paused");
        console2.log("cUSDCMock:", address(cusdc));
        console2.log("  name:", cusdc.name());
        console2.log("  symbol:", cusdc.symbol());
        console2.log("  decimals:", cusdc.decimals());
        console2.log("  underlying:", cusdc.underlying());
        console2.log("  rate:", cusdc.rate());
        console2.log("  protocolId:", cusdc.confidentialProtocolId());

        // Verify Registry
        require(address(registry).code.length > 0, "Registry has no code");
        require(registry.isConfidentialTokenValid(address(cusdc)), "cUSDCMock not valid in registry");
        (bool forwardValid, address registeredCusdc) = registry.getConfidentialTokenAddress(address(usdc));
        require(forwardValid && registeredCusdc == address(cusdc), "Registry forward mapping mismatch");
        (bool reverseValid, address registeredUsdc) = registry.getTokenAddress(address(cusdc));
        require(reverseValid && registeredUsdc == address(usdc), "Registry reverse mapping mismatch");
        console2.log("ConfidentialTokenRegistry:", address(registry));
        console2.log("  registered pairs:", registry.getTokenConfidentialTokenPairsLength());

        // Verify Zama FHEVM Host Contracts
        require(BscTestnetAddresses.ZAMA_ACL.code.length > 0, "ZAMA_ACL has no code");
        require(BscTestnetAddresses.ZAMA_COPROCESSOR.code.length > 0, "ZAMA_COPROCESSOR has no code");
        require(BscTestnetAddresses.ZAMA_INPUT_VERIFIER.code.length > 0, "ZAMA_INPUT_VERIFIER has no code");
        require(BscTestnetAddresses.ZAMA_KMS_VERIFIER.code.length > 0, "ZAMA_KMS_VERIFIER has no code");
        require(BscTestnetAddresses.ZAMA_PROTOCOL_CONFIG.code.length > 0, "ZAMA_PROTOCOL_CONFIG has no code");
        console2.log("Zama Host Contracts: ALL DEPLOYED");
    }
}
