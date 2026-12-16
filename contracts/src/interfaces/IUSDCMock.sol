// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title IUSDCMock
/// @notice Minimal interface for the USDCMock ERC-20 token deployed on BSC Testnet.
interface IUSDCMock {
    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function decimals() external view returns (uint8);
    function totalSupply() external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function mint(address to, uint256 amount) external;
}
