import { Contract, JsonRpcProvider } from "ethers";

export const SEPOLIA_CHAIN_ID = 11155111;

export const TOKEN_ADDRESS =
  import.meta.env.VITE_TOKEN_ADDRESS ?? "0x34AfBD26FF98f89B1099De7887270b6A24a167cC";

// Anything in a frontend is public, so never put your private RPC URL here.
const RPC_URL =
  import.meta.env.VITE_PUBLIC_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";

export const ABI = [
  // Read
  "function goldInVault() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function isAllowed(address) view returns (bool)",
  // Write
  "function transfer(address to, uint256 amount) returns (bool)",
  "function redeem(uint256 amount)",
  // Errors, so ethers can tell us why a transaction would fail
  "error ZeroAmount()",
  "error NotAllowed(address account)",
  "error EnforcedPause()",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
];

const provider = new JsonRpcProvider(RPC_URL, SEPOLIA_CHAIN_ID, { staticNetwork: true });

// Read-only: works for every visitor, with or without a wallet.
export const readToken = new Contract(TOKEN_ADDRESS, ABI, provider);

export async function readReserves() {
  // Read both numbers from the same block, so they always match each other.
  const blockTag = await provider.getBlockNumber();
  const [vault, supply] = await Promise.all([
    readToken.goldInVault({ blockTag }),
    readToken.totalSupply({ blockTag }),
  ]);
  return { vault, supply, block: blockTag };
}

export async function readAccount(address) {
  const [balance, allowed] = await Promise.all([
    readToken.balanceOf(address),
    readToken.isAllowed(address),
  ]);
  return { balance, allowed };
}
