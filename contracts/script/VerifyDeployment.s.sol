// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {BscTestnetAddresses} from "../src/BscTestnetAddresses.sol";
import {SlipSealPayroll} from "../src/SlipSealPayroll.sol";

/// @title VerifyDeployment
/// @notice Read-only post-deployment verification script for a live SlipSealPayroll contract on BSC Testnet (97).
/// @dev Usage:
///        SLIPSEAL_PAYROLL_ADDRESS=0x... forge script script/VerifyDeployment.s.sol --rpc-url bsc_testnet
contract VerifyDeployment is Script {
    function run() external view {
        require(block.chainid == BscTestnetAddresses.CHAIN_ID, "Expected BSC Testnet (chainId 97)");

        address payrollAddr = vm.envAddress("SLIPSEAL_PAYROLL_ADDRESS");
        require(payrollAddr != address(0), "SLIPSEAL_PAYROLL_ADDRESS is zero");
        require(payrollAddr.code.length > 0, "SlipSealPayroll has no bytecode on target chain");

        SlipSealPayroll payroll = SlipSealPayroll(payrollAddr);
        address token = address(payroll.CONFIDENTIAL_TOKEN());
        uint256 protocolId = payroll.confidentialProtocolId();
        uint256 maxBatch = payroll.MAX_BATCH_SIZE();
        uint256 maxNameLen = payroll.MAX_NAME_LENGTH();
        uint256 maxPeriodLen = payroll.MAX_PERIOD_LABEL_LENGTH();
        uint256 orgCount = payroll.orgCount();

        require(token == BscTestnetAddresses.CUSDC_MOCK, "CONFIDENTIAL_TOKEN does not match BSC Testnet cUSDCMock");
        require(protocolId == 10001, "Unexpected confidentialProtocolId for BSC Testnet");
        require(maxBatch == 20, "Unexpected MAX_BATCH_SIZE");
        require(maxNameLen == 64, "Unexpected MAX_NAME_LENGTH");
        require(maxPeriodLen == 64, "Unexpected MAX_PERIOD_LABEL_LENGTH");

        console2.log("=== SlipSealPayroll Post-Deploy Verification ===");
        console2.log("Chain ID:", block.chainid);
        console2.log("Block Number:", block.number);
        console2.log("SlipSealPayroll:", payrollAddr);
        console2.log("Bytecode size (bytes):", payrollAddr.code.length);
        console2.log("CONFIDENTIAL_TOKEN:", token);
        console2.log("confidentialProtocolId:", protocolId);
        console2.log("MAX_BATCH_SIZE:", maxBatch);
        console2.log("MAX_NAME_LENGTH:", maxNameLen);
        console2.log("MAX_PERIOD_LABEL_LENGTH:", maxPeriodLen);
        console2.log("orgCount:", orgCount);
        console2.log("Status: VERIFIED");
    }
}
