// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title GoldToken (DEMO ONLY - not backed by real gold, not for sale)
/// @notice 1 whole token represents 1 pretend gram of gold.
contract GoldToken is ERC20, Ownable, Pausable {
    error ZeroAmount();
    error NotEnoughGold(uint256 available, uint256 requested);
    error NotAllowed(address account);

    /// @notice Pretend grams of gold in the vault, with 18 decimals like the token.
    uint256 public goldInVault;

    /// @notice Wallets approved to receive and send tokens.
    mapping(address account => bool) public isAllowed;

    event Minted(address indexed to, uint256 amount);
    event Redeemed(address indexed from, uint256 amount);
    event GoldAdded(uint256 amount);
    event GoldRemoved(uint256 amount);
    event AllowedChanged(address indexed account, bool allowed);

    /// The deployer becomes the owner, acting as the pretend gold company.
    constructor() ERC20("Demo Gold Token", "dGOLD") Ownable(msg.sender) {}

    /// @notice The company approves a wallet, or takes the approval away.
    function setAllowed(address account, bool allowed) external onlyOwner {
        isAllowed[account] = allowed;
        emit AllowedChanged(account, allowed);
    }

    /// @notice Emergency stop: blocks minting, transfers and redeeming.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Turns everything back on.
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Grams in the vault that no token represents yet.
    function availableGold() public view returns (uint256) {
        return goldInVault - totalSupply();
    }

    /// @notice The company records new gold arriving in the vault.
    function addGold(uint256 amount) external onlyOwner {
        if (amount == 0) revert ZeroAmount();
        goldInVault += amount;
        emit GoldAdded(amount);
    }

    /// @notice The company takes out gold, but never gold that backs a token.
    function removeGold(uint256 amount) external onlyOwner {
        if (amount == 0) revert ZeroAmount();
        uint256 available = availableGold();
        if (amount > available) revert NotEnoughGold(available, amount);
        goldInVault -= amount;
        emit GoldRemoved(amount);
    }

    /// @notice The company creates tokens after a customer "buys" gold.
    function mint(address to, uint256 amount) external onlyOwner {
        if (amount == 0) revert ZeroAmount();
        uint256 available = availableGold();
        if (amount > available) revert NotEnoughGold(available, amount);
        _mint(to, amount);
        emit Minted(to, amount);
    }

    /// @notice A customer destroys their own tokens to "collect" the gold.
    function redeem(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        _burn(msg.sender, amount);
        goldInVault -= amount; // the customer takes this gold away
        emit Redeemed(msg.sender, amount);
    }

    /// @dev OpenZeppelin calls this for every mint, transfer and burn,
    /// so one check here covers all of them.
    /// Mint: from is address(0). Burn: to is address(0).
    function _update(address from, address to, uint256 value) internal override whenNotPaused {
        bool isMint = from == address(0);
        bool isBurn = to == address(0);

        // A burn skips the allowlist, so a removed customer can still redeem.
        if (!isBurn) {
            if (!isMint && !isAllowed[from]) revert NotAllowed(from);
            if (!isAllowed[to]) revert NotAllowed(to);
        }

        super._update(from, to, value);
    }
}
