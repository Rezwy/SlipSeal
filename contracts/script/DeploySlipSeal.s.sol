// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {BscTestnetAddresses} from "../src/BscTestnetAddresses.sol";
import {SlipSealPayroll} from "../src/SlipSealPayroll.sol";

/// @title DeploySlipSeal
/// @notice Deploys SlipSealPayroll pointing to cUSDCMock on BNB Smart Chain Testnet (chainId 97).
/// @dev Usage (simulation):
///        forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet
///      Usage (broadcast):
///        PRIVATE_KEY=0x... forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast
contract DeploySlipSeal is Script {
    function run() external returns (SlipSealPayroll deployed) {
        require(block.chainid == BscTestnetAddresses.CHAIN_ID, "Expected BSC Testnet (chainId 97)");

        address cusdc = vm.envOr("CUSDC_MOCK_ADDRESS", BscTestnetAddresses.CUSDC_MOCK);
        require(cusdc.code.length > 0, "cUSDCMock has no code on target chain");

        uint256 deployerKey = vm.envOr("PRIVATE_KEY", uint256(0));
        if (deployerKey != 0) {
            vm.startBroadcast(deployerKey);
        } else {
            vm.startBroadcast();
        }

        deployed = new SlipSealPayroll(cusdc);

        vm.stopBroadcast();

        console2.log("=== SlipSealPayroll Deployment ===");
        console2.log("Chain ID:", block.chainid);
        console2.log("SlipSealPayroll:", address(deployed));
        console2.log("cUSDCMock:", cusdc);
        console2.log("confidentialProtocolId:", deployed.confidentialProtocolId());
    }
}
