import { useEffect, useState } from "react";
import { formatUnits, isAddress, parseUnits } from "ethers";
import { readAccount } from "./contract.js";
import { connectWallet, explainError, redeemTokens, sendTokens } from "./wallet.js";

function toAmount(text) {
  let amount;
  try {
    amount = parseUnits(text.trim(), 18);
  } catch {
    throw new Error("Enter a valid amount, such as 1.5");
  }
  if (amount <= 0n) throw new Error("Enter an amount above zero.");
  return amount;
}

export default function Wallet({ onChange }) {
  const [wallet, setWallet] = useState(null); // { signer, address }
  const [account, setAccount] = useState(null); // { balance, allowed }
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null); // { ok, text, hash }
  const [to, setTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [redeemAmount, setRedeemAmount] = useState("");

  // If the user switches account or network in MetaMask, ask them to connect again.
  useEffect(() => {
    if (!window.ethereum?.on) return;
    const reset = () => {
      setWallet(null);
      setAccount(null);
    };
    window.ethereum.on("accountsChanged", reset);
    window.ethereum.on("chainChanged", reset);
    return () => {
      window.ethereum.removeListener("accountsChanged", reset);
      window.ethereum.removeListener("chainChanged", reset);
    };
  }, []);

  // Runs any wallet action with the same loading and error handling.
  async function run(label, action) {
    setBusy(label);
    setMessage(null);
    try {
      await action();
    } catch (err) {
      console.error(err);
      setMessage({ ok: false, text: explainError(err) });
    } finally {
      setBusy("");
    }
  }

  const connect = () =>
    run("Connecting…", async () => {
      const connected = await connectWallet();
      setAccount(await readAccount(connected.address));
      setWallet(connected);
    });

  async function finish(text, hash) {
    setMessage({ ok: true, text, hash });
    setAccount(await readAccount(wallet.address));
    onChange(); // refresh the proof of reserves
  }

  function handleSend(event) {
    event.preventDefault();
    run("Sending… confirm in your wallet, then wait for the block.", async () => {
      const receiver = to.trim();
      if (!isAddress(receiver)) throw new Error("Enter a valid wallet address.");
      const hash = await sendTokens(wallet.signer, receiver, toAmount(sendAmount));
      setSendAmount("");
      await finish("Tokens sent.", hash);
    });
  }

  function handleRedeem(event) {
    event.preventDefault();
    run("Redeeming… confirm in your wallet, then wait for the block.", async () => {
      const hash = await redeemTokens(wallet.signer, toAmount(redeemAmount));
      setRedeemAmount("");
      await finish("Tokens redeemed.", hash);
    });
  }

  return (
    <section>
      <h2>Your wallet</h2>

      {!wallet && <button onClick={connect} disabled={!!busy}>Connect MetaMask</button>}

      {wallet && account && (
        <>
          <dl>
            <div>
              <dt>Address</dt>
              <dd title={wallet.address}>{wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}</dd>
            </div>
            <div>
              <dt>Balance</dt>
              <dd>{formatUnits(account.balance, 18)} dGOLD</dd>
            </div>
            <div>
              <dt>Approved to send and receive</dt>
              <dd>{account.allowed ? "Yes" : "No"}</dd>
            </div>
          </dl>

          <form onSubmit={handleSend}>
            <h3>Send tokens</h3>
            <label>
              To
              <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="0x…" autoComplete="off" required />
            </label>
            <label>
              Amount
              <input value={sendAmount} onChange={(e) => setSendAmount(e.target.value)} inputMode="decimal" autoComplete="off" required />
            </label>
            <button disabled={!!busy}>Send</button>
          </form>

          <form onSubmit={handleRedeem}>
            <h3>Redeem for gold</h3>
            <p className="small">This destroys the tokens for good.</p>
            <label>
              Amount
              <input value={redeemAmount} onChange={(e) => setRedeemAmount(e.target.value)} inputMode="decimal" autoComplete="off" required />
            </label>
            <button disabled={!!busy}>Redeem</button>
          </form>
        </>
      )}

      <div role="status">
        {busy && <p>{busy}</p>}
        {message && (
          <p className={message.ok ? "ok" : "error"}>
            {message.text}{" "}
            {message.hash && (
              <a href={`https://sepolia.etherscan.io/tx/${message.hash}`} target="_blank" rel="noreferrer">
                View transaction
              </a>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
