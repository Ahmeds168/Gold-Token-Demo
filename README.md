# Demo Gold Token (dGOLD)

An asset-backed ERC-20 token with an on-chain reserve check, built with Solidity, Foundry, OpenZeppelin and React.

> **Demo only.** It runs on the Sepolia test network. There is no real gold, and the token is not for sale.

**Contract:** [`0x34AfBD26FF98f89B1099De7887270b6A24a167cC`](https://sepolia.etherscan.io/address/0x34AfBD26FF98f89B1099De7887270b6A24a167cC) (verified on Etherscan)

## How it works

One token represents one pretend gram of gold. The contract enforces one main rule: **tokens in circulation can never exceed the gold recorded in the vault.**

| Function | Who can call it | What it does |
|---|---|---|
| `addGold` | Owner | Records gold arriving in the vault |
| `removeGold` | Owner | Takes out gold, but never gold that backs a token |
| `mint` | Owner | Creates tokens, up to the gold still available |
| `transfer` | Approved holders | Moves tokens between approved wallets |
| `redeem` | Any holder | Burns the caller's tokens and removes that gold from the vault |
| `setAllowed` | Owner | Approves a wallet or removes its approval |
| `pause` / `unpause` | Owner | Stops or restarts minting, transfers and redeeming |

## Design decisions

- **One place for the transfer rules.** The allowlist and pause checks live in `_update`, which OpenZeppelin calls for every mint, transfer and burn, so no route skips them.
- **Removed customers can still redeem.** A wallet that loses its approval cannot send or receive tokens, but it can still redeem them, unless the token is paused.
- **Custom errors.** Reverts say what went wrong, such as `NotEnoughGold(available, requested)`, and the frontend turns them into plain messages.

## Limitations

- The contract trusts the owner's figure for the vault. It cannot see a real vault. A production system would need independent audits or a reserve oracle.
- One owner wallet controls everything. A production system would use a multisig and separate roles.
- The code has not been audited.

## Project layout

```
src/GoldToken.sol                Token contract
test/GoldToken.t.sol             18 Foundry tests
script/DeployGoldToken.s.sol     Deploy script
frontend/                        React app (Vite, ethers v6)
```

## Run the tests

```bash
git clone --recurse-submodules https://github.com/Ahmeds168/Gold-Token-Demo.git
cd Gold-Token-Demo
forge test -vv
```

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

The reserves page works without a wallet. Sending and redeeming need MetaMask on Sepolia.

## Deploy

Create a `.env` file with `SEPOLIA_RPC_URL`, and import a test wallet with `cast wallet import sepolia-deployer --interactive`. Then:

```bash
source .env
forge script script/DeployGoldToken.s.sol --rpc-url "$SEPOLIA_RPC_URL" --account sepolia-deployer --broadcast --slow --skip-simulation
```

### Why those two flags

The first deployment failed, and each flag fixes one cause:

- **`--skip-simulation`**: Sepolia's Glamsterdam upgrade raised the cost of storing contract code. Forge's local estimate used the older prices, so the deployment ran out of gas. This flag takes the gas limits from the Sepolia node instead.
- **`--slow`**: the deployer wallet has an EIP-7702 delegation, and nodes accept only one pending transaction at a time from such wallets. This flag waits for each transaction before sending the next.

The failure was easy to miss. A follow-up call to the empty address still returned `status 1 (success)`, and the missing event logs were the clue that no contract was there.