import { BrowserProvider, Contract } from "ethers";
import { ABI, readToken, SEPOLIA_CHAIN_ID, TOKEN_ADDRESS } from "./contract.js";

/** Asks MetaMask for an account and switches it to Sepolia. */
export async function connectWallet() {
  if (!window.ethereum) throw new Error("No wallet found. Install MetaMask, then reload this page.");

  await window.ethereum.request({ method: "eth_requestAccounts" });
  await window.ethereum.request({
    method: "wallet_switchEthereumChain",
    params: [{ chainId: "0x" + SEPOLIA_CHAIN_ID.toString(16) }],
  });

  const signer = await new BrowserProvider(window.ethereum).getSigner();
  return { signer, address: await signer.getAddress() };
}

/** Sends tokens to another approved wallet. */
export async function sendTokens(signer, to, amount) {
  const from = await signer.getAddress();

  // 1. Practice run. Costs nothing, and throws the contract's error if it would fail.
  await readToken.transfer.staticCall(to, amount, { from });

  // 2. The real transaction. MetaMask asks the user to confirm.
  const token = new Contract(TOKEN_ADDRESS, ABI, signer);
  const tx = await token.transfer(to, amount);

  // 3. Wait until it is in a block.
  await tx.wait();
  return tx.hash;
}

/** Burns the user's own tokens. */
export async function redeemTokens(signer, amount) {
  const from = await signer.getAddress();

  // 1. Practice run, as the user, so the contract checks their balance.
  await readToken.redeem.staticCall(amount, { from });

  // 2. The real transaction.
  const token = new Contract(TOKEN_ADDRESS, ABI, signer);
  const tx = await token.redeem(amount);

  // 3. Wait until it is in a block.
  await tx.wait();
  return tx.hash;
}

/** Turns an ethers or MetaMask error into a sentence for the user. */
export function explainError(err) {
  if (err?.code === "ACTION_REJECTED" || err?.code === 4001) return "You cancelled it in your wallet.";

  switch (err?.revert?.name) {
    case "NotAllowed":
      return `This wallet is not approved: ${err.revert.args[0]}`;
    case "ERC20InsufficientBalance":
      return "You do not have that many tokens.";
    case "EnforcedPause":
      return "The token is paused right now.";
    case "ZeroAmount":
      return "Enter an amount above zero.";
    default:
      return err?.shortMessage ?? err?.message ?? "Something went wrong.";
  }
}
