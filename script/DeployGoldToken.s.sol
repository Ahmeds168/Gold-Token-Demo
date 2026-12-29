// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {GoldToken} from "../src/GoldToken.sol";

/// Deploys GoldToken and sets up a small demo: 100 grams, 5 tokens minted.
contract DeployGoldToken is Script {
    function run() external returns (GoldToken token) {
        vm.startBroadcast(); // everything below is sent as real transactions

        token = new GoldToken();
        address deployer = token.owner(); // the wallet that deployed the token

        token.addGold(100 ether);
        token.setAllowed(deployer, true);
        token.mint(deployer, 5 ether);

        vm.stopBroadcast();

        console.log("GoldToken:", address(token));
        console.log("Owner:", token.owner());
    }
}
