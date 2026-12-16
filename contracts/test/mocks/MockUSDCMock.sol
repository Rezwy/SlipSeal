// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IUSDCMock} from "../../src/interfaces/IUSDCMock.sol";

/// @title MockUSDCMock
/// @notice Minimal 6-decimal ERC-20 mock mirroring USDCMock on BSC Testnet for local Foundry tests.
contract MockUSDCMock is IUSDCMock {
    string public constant name = "USD Coin (Mock)";
    string public constant symbol = "USDCMock";
    uint8 public constant decimals = 6;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function mint(address to, uint256 amount) external {
        require(to != address(0), "MockUSDC: mint to zero");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        return _transfer(msg.sender, to, value);
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= value, "MockUSDC: insufficient allowance");
        allowance[from][msg.sender] = allowed - value;
        return _transfer(from, to, value);
    }

    function _transfer(address from, address to, uint256 value) internal returns (bool) {
        require(to != address(0), "MockUSDC: transfer to zero");
        uint256 bal = balanceOf[from];
        require(bal >= value, "MockUSDC: insufficient balance");
        balanceOf[from] = bal - value;
        balanceOf[to] += value;
        emit Transfer(from, to, value);
        return true;
    }
}
