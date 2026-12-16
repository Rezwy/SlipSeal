// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title IConfidentialTokenRegistry
/// @notice Interface matching the verified ConfidentialTokenWrappersRegistry deployed on BSC Testnet.
interface IConfidentialTokenRegistry {
    struct TokenWrapperPair {
        address tokenAddress;
        address confidentialTokenAddress;
        bool isValid;
    }

    function isConfidentialTokenValid(address confidentialTokenAddress) external view returns (bool);
    function getConfidentialTokenAddress(address tokenAddress)
        external
        view
        returns (bool isValid, address confidentialTokenAddress);
    function getTokenAddress(address confidentialTokenAddress)
        external
        view
        returns (bool isValid, address tokenAddress);
    function getTokenConfidentialTokenPairsLength() external view returns (uint256);
    function getTokenConfidentialTokenPair(uint256 index) external view returns (TokenWrapperPair memory);
    function getTokenConfidentialTokenPairs() external view returns (TokenWrapperPair[] memory);
}
