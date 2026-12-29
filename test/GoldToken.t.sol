// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {GoldToken} from "../src/GoldToken.sol";

contract GoldTokenTest is Test {
    GoldToken token;
    address customer = makeAddr("customer");

    // Runs before every test. This test contract is the owner.
    function setUp() public {
        token = new GoldToken();
        token.addGold(100 ether); // start with 100 grams in the vault
        token.setAllowed(customer, true); // approve the customer
    }

    function test_OwnerCanMint() public {
        token.mint(customer, 5 ether); // "ether" = 18 decimals, so 5 tokens
        assertEq(token.balanceOf(customer), 5 ether);
        assertEq(token.totalSupply(), 5 ether);
    }

    function test_RevertWhen_NonOwnerMints() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, customer));
        vm.prank(customer); // the next call comes from the customer
        token.mint(customer, 5 ether);
    }

    function test_CustomerCanRedeem() public {
        token.mint(customer, 5 ether);
        vm.prank(customer);
        token.redeem(2 ether);
        assertEq(token.balanceOf(customer), 3 ether);
        assertEq(token.totalSupply(), 3 ether);
    }

    function test_RevertWhen_RedeemingMoreThanBalance() public {
        token.mint(customer, 5 ether);
        vm.expectRevert(
            abi.encodeWithSelector(IERC20Errors.ERC20InsufficientBalance.selector, customer, 5 ether, 6 ether)
        );
        vm.prank(customer);
        token.redeem(6 ether);
    }

    function test_RevertWhen_AmountIsZero() public {
        vm.expectRevert(GoldToken.ZeroAmount.selector);
        token.mint(customer, 0);

        vm.expectRevert(GoldToken.ZeroAmount.selector);
        token.redeem(0);
    }

    function test_CustomerCanTransfer() public {
        address friend = makeAddr("friend");
        token.setAllowed(friend, true);
        token.mint(customer, 5 ether);

        vm.prank(customer);
        token.transfer(friend, 2 ether);

        assertEq(token.balanceOf(customer), 3 ether);
        assertEq(token.balanceOf(friend), 2 ether);
        assertEq(token.totalSupply(), 5 ether);
    }

    // ---------- Stage 2: the vault ----------

    function test_CanMintExactlyAllTheGold() public {
        token.mint(customer, 100 ether);
        assertEq(token.availableGold(), 0);
    }

    function test_RevertWhen_MintingMoreThanTheGold() public {
        token.mint(customer, 60 ether); // 40 grams left
        vm.expectRevert(abi.encodeWithSelector(GoldToken.NotEnoughGold.selector, 40 ether, 41 ether));
        token.mint(customer, 41 ether);
    }

    function test_RedeemTakesGoldOutOfTheVault() public {
        token.mint(customer, 5 ether);
        vm.prank(customer);
        token.redeem(2 ether);
        assertEq(token.goldInVault(), 98 ether);
        assertEq(token.totalSupply(), 3 ether);
        assertEq(token.availableGold(), 95 ether);
    }

    function test_RevertWhen_NonOwnerAddsGold() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, customer));
        vm.prank(customer);
        token.addGold(1 ether);
    }

    function test_RevertWhen_RemovingBackedGold() public {
        token.mint(customer, 60 ether); // 40 grams are free

        vm.expectRevert(abi.encodeWithSelector(GoldToken.NotEnoughGold.selector, 40 ether, 50 ether));
        token.removeGold(50 ether);

        token.removeGold(40 ether);
        assertEq(token.goldInVault(), 60 ether);
    }

    // ---------- Stage 3: allowlist and pause ----------

    function test_RevertWhen_MintingToUnapprovedWallet() public {
        address stranger = makeAddr("stranger");
        vm.expectRevert(abi.encodeWithSelector(GoldToken.NotAllowed.selector, stranger));
        token.mint(stranger, 1 ether);
    }

    function test_RevertWhen_TransferringToUnapprovedWallet() public {
        address stranger = makeAddr("stranger");
        token.mint(customer, 5 ether);

        vm.expectRevert(abi.encodeWithSelector(GoldToken.NotAllowed.selector, stranger));
        vm.prank(customer);
        token.transfer(stranger, 1 ether);
    }

    function test_RemovedCustomerCannotSendButCanRedeem() public {
        address friend = makeAddr("friend");
        token.setAllowed(friend, true);
        token.mint(customer, 5 ether);
        token.setAllowed(customer, false); // approval taken away

        vm.expectRevert(abi.encodeWithSelector(GoldToken.NotAllowed.selector, customer));
        vm.prank(customer);
        token.transfer(friend, 1 ether);

        vm.prank(customer);
        token.redeem(5 ether);
        assertEq(token.balanceOf(customer), 0);
    }

    function test_RevertWhen_NonOwnerChangesAllowlist() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, customer));
        vm.prank(customer);
        token.setAllowed(customer, true);
    }

    function test_RevertWhen_NonOwnerPauses() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, customer));
        vm.prank(customer);
        token.pause();
    }

    function test_PauseBlocksMintAndRedeem() public {
        token.mint(customer, 5 ether);
        token.pause();

        vm.expectRevert(Pausable.EnforcedPause.selector);
        token.mint(customer, 1 ether);

        vm.expectRevert(Pausable.EnforcedPause.selector);
        vm.prank(customer);
        token.redeem(1 ether);
    }

    function test_PauseBlocksTransferUntilUnpaused() public {
        address friend = makeAddr("friend");
        token.setAllowed(friend, true);
        token.mint(customer, 5 ether);

        token.pause();
        vm.expectRevert(Pausable.EnforcedPause.selector);
        vm.prank(customer);
        token.transfer(friend, 2 ether);

        token.unpause();
        vm.prank(customer);
        token.transfer(friend, 2 ether);
        assertEq(token.balanceOf(friend), 2 ether);
    }
}
