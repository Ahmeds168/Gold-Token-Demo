import { Contract, JsonRpcProvider } from "ethers";

const SEPOLIA_CHAIN_ID = 11155111;

export const TOKEN_ADDRESS =
  import.meta.env.VITE_TOKEN_ADDRESS ?? "0x34AfBD26FF98f89B1099De7887270b6A24a167cC";

// Anything in a frontend is public, so never put your private RPC URL here.
const RPC_URL =
  import.meta.env.VITE_PUBLIC_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";

// Only the functions this page reads.
const ABI = [
  "function goldInVault() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
];

const provider = new JsonRpcProvider(RPC_URL, SEPOLIA_CHAIN_ID, { staticNetwork: true });
const token = new Contract(TOKEN_ADDRESS, ABI, provider);

export async function readReserves() {
  // Read both numbers from the same block, so they always match each other.
  const blockTag = await provider.getBlockNumber();
  const [vault, supply] = await Promise.all([
    token.goldInVault({ blockTag }),
    token.totalSupply({ blockTag }),
  ]);
  return { vault, supply, block: blockTag };
}
