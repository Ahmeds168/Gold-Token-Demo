import { useCallback, useEffect, useState } from "react";
import { formatUnits } from "ethers";
import { readReserves, TOKEN_ADDRESS } from "./contract.js";
import Wallet from "./Wallet.jsx";

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await readReserves());
    } catch (err) {
      console.error(err);
      setError("Could not read the contract. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const backed = data && data.vault >= data.supply;

  return (
    <main>
      <h1>Demo Gold Token</h1>
      <p className="notice">
        Demo on the Sepolia test network. There is no real gold, and the token is not for sale.
      </p>

      <h2>Proof of reserves</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p>Reading the contract…</p>}

      {data && (
        <>
          <p className={backed ? "status ok" : "status bad"}>
            {backed ? "Every token is backed" : "Not fully backed"}
          </p>
          <dl>
            <div>
              <dt>Gold in vault</dt>
              <dd>{formatUnits(data.vault, 18)} g</dd>
            </div>
            <div>
              <dt>Tokens in circulation</dt>
              <dd>{formatUnits(data.supply, 18)} dGOLD</dd>
            </div>
            <div>
              <dt>Gold still available</dt>
              <dd>{formatUnits(data.vault - data.supply, 18)} g</dd>
            </div>
          </dl>
          <p className="small">Read at block {data.block}</p>
        </>
      )}

      <button onClick={load} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</button>
      <p className="small">
        <a href={`https://sepolia.etherscan.io/address/${TOKEN_ADDRESS}`} target="_blank" rel="noreferrer">
          View the verified contract on Etherscan
        </a>
      </p>

      <Wallet onChange={load} />
    </main>
  );
}
