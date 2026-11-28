import { m } from "motion/react";
import { useMemo, useState } from "react";
import { FAUCET_URL, FRIENDBOT_URL } from "../config";
import { formatAmount, mulDivCeil, mulDivFloor, parseAmount, toInput } from "../lib/amount";
import { exact } from "../lib/motion";
import { fit } from "../lib/fit";
import { fundWithFriendbot, prepareDeposit, prepareRedeem, prepareTrustline, prepareWithdraw, readEvents, type VaultEvent } from "../lib/stellar";
import { useTx } from "../state/useTx";
import { useVault } from "../state/vault";
import { useWallet } from "../state/wallet";
import { Line, Receipt, Tracker, TxOutcome } from "./TxFlow";
import { Btn, ErrorNote } from "./Ui";

export type Mode = "deposit" | "withdraw";
type Unit = "usdc" | "shares";

interface ReceiptData {
  mode: Mode;
  unit: Unit;
  assets: bigint;
  shares: bigint;
  sharesBefore: bigint;
  walletBefore: bigint;
  event?: VaultEvent;
  hash?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Ticket({ initialMode = "deposit", fixedMode = false }: { initialMode?: Mode; fixedMode?: boolean }) {
  const { address, wrongNetwork, connect, connecting } = useWallet();
  const { totals, position, account, refresh } = useVault();
  const tx = useTx();
  const setupTx = useTx();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [unit, setUnit] = useState<Unit>("usdc");
  const [amount, setAmount] = useState("");
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [setupErr, setSetupErr] = useState<string | null>(null);

  const A = totals?.totalAssets ?? 0n;
  const S = totals?.totalShares ?? 0n;
  const wallet = account?.usdc ?? 0n;
  const myShares = position?.shares ?? 0n;
  const myAssets = position?.assets ?? 0n;
  const busy = ["checking", "signing", "sending"].includes(tx.state.phase);
  const showTracker = busy || tx.state.phase === "confirmed";

  const calc = useMemo(() => {
    const p = parseAmount(amount);
    const value = p.ok ? p.value : 0n;
    if (mode === "deposit") {
      const shares = S === 0n ? value : mulDivFloor(value, S, A);
      return { p, value, assets: value, shares, formula: S === 0n ? "Empty vault: 1 USDC = 1 share" : `${formatAmount(value)} × ${formatAmount(S)} ÷ ${formatAmount(A)} = ${formatAmount(shares)} shares` };
    }
    if (unit === "usdc") {
      const shares = S === 0n ? 0n : mulDivCeil(value, S, A);
      return { p, value, assets: value, shares, formula: `${formatAmount(value)} × ${formatAmount(S)} ÷ ${formatAmount(A)} = ${formatAmount(shares)} shares (rounded up)` };
    }
    const assets = S === 0n ? 0n : mulDivFloor(value, A, S);
    return { p, value, assets, shares: value, formula: `${formatAmount(value)} × ${formatAmount(A)} ÷ ${formatAmount(S)} = ${formatAmount(assets)} USDC (rounded down)` };
  }, [amount, mode, unit, A, S]);

  // The one button: its label names whatever is blocking.
  type Action = { label: string; onClick?: () => void; href?: string; disabled?: boolean };
  const action: Action = (() => {
    if (!address) return { label: connecting ? "Connecting…" : "Connect wallet", onClick: connect, disabled: connecting };
    if (wrongNetwork) return { label: "Switch your wallet to Testnet", disabled: true };
    if (!account || !totals) return { label: "Loading your balances…", disabled: true };
    if (!account.exists)
      return {
        label: setupTx.state.phase === "checking" ? "Getting test XLM…" : "Get free test XLM first",
        onClick: async () => {
          setSetupErr(null);
          try {
            await fundWithFriendbot(address, FRIENDBOT_URL);
            await refresh();
          } catch (e) {
            setSetupErr(e instanceof Error ? e.message : String(e));
          }
        },
      };
    if (mode === "deposit" && !account.hasTrustline)
      return {
        label: ["checking", "signing", "sending"].includes(setupTx.state.phase) ? "Turning on USDC…" : "Turn on USDC in your wallet",
        onClick: () => setupTx.run(address, () => prepareTrustline(address), () => refresh()),
      };
    if (mode === "deposit" && wallet === 0n) return { label: "Get free test USDC ↗", href: FAUCET_URL };
    const p = calc.p;
    if (!p.ok && p.reason === "empty") return { label: "Enter an amount", disabled: true };
    if (!p.ok) return { label: p.reason === "decimals" ? "Use up to 7 decimal places" : "Enter a number", disabled: true };
    if (calc.value <= 0n) return { label: "Enter more than 0", disabled: true };
    if (mode === "deposit") {
      if (calc.value > wallet) return { label: "Not enough USDC in your wallet", disabled: true };
      if (calc.shares === 0n) return { label: "Too small to mint a share", disabled: true };
      return { label: `Deposit ${formatAmount(calc.value)} USDC`, onClick: () => submit() };
    }
    if (myShares === 0n) return { label: "You have no shares yet", disabled: true };
    if (unit === "usdc" && calc.value > myAssets) return { label: `You can withdraw up to ${formatAmount(myAssets)} USDC`, disabled: true };
    if (unit === "shares" && calc.value > myShares) return { label: `You only have ${formatAmount(myShares)} shares`, disabled: true };
    if (calc.assets === 0n) return { label: "Too few shares to pay out", disabled: true };
    return unit === "usdc"
      ? { label: `Withdraw ${formatAmount(calc.value)} USDC`, onClick: () => submit() }
      : { label: `Hand back ${formatAmount(calc.value)} shares`, onClick: () => submit() };
  })();

  const submit = () => {
    if (!address) return;
    const before = { sharesBefore: myShares, walletBefore: wallet };
    const snap = { mode, unit, assets: calc.assets, shares: calc.shares };
    const prepare =
      mode === "deposit"
        ? () => prepareDeposit(address, calc.value)
        : unit === "usdc"
          ? () => prepareWithdraw(address, calc.value)
          : () => prepareRedeem(address, calc.value);
    setReceipt(null);
    tx.run(address, prepare, async (r, hash) => {
      let event: VaultEvent | undefined;
      try {
        const evs = await readEvents();
        event = evs.find((e) => e.hash === hash);
      } catch {
        /* receipt still shows the return value */
      }
      const ret = typeof r.returnValue === "bigint" ? r.returnValue : undefined;
      const exactSnap = {
        ...snap,
        assets: event?.assets ?? (mode === "withdraw" && unit === "shares" ? ret ?? snap.assets : snap.assets),
        shares: event?.shares ?? (mode === "deposit" || unit === "usdc" ? ret ?? snap.shares : snap.shares),
      };
      setReceipt({ ...exactSnap, ...before, event, hash });
      await sleep(700); // proof first, then the numbers roll
      await refresh();
    });
  };

  const newOne = () => {
    tx.reset();
    setReceipt(null);
    setAmount("");
  };

  const max = () => {
    if (mode === "deposit") setAmount(toInput(wallet));
    else setAmount(toInput(unit === "usdc" ? myAssets : myShares));
  };

  const inUnit = mode === "deposit" || unit === "usdc" ? "USDC" : "Shares";
  const outUnit = mode === "deposit" ? "Shares" : unit === "usdc" ? "Shares" : "USDC";
  const outValue = mode === "deposit" ? calc.shares : unit === "usdc" ? calc.shares : calc.assets;
  const balanceHint = !address ? "" : mode === "deposit" ? `Wallet ${formatAmount(wallet)}` : unit === "usdc" ? `Up to ${formatAmount(myAssets)} USDC` : `You hold ${formatAmount(myShares)}`;
  const over = action.disabled && /Not enough|up to|only have/.test(action.label);

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <section className="card ticket" aria-label={mode === "deposit" ? "Deposit" : "Withdraw"} style={{ position: "relative", zIndex: 2 }}>
        {!fixedMode && !showTracker && (
          <div className="seg" role="tablist" aria-label="Action">
            {(["deposit", "withdraw"] as Mode[]).map((md) => (
              <button key={md} role="tab" aria-selected={mode === md} onClick={() => { setMode(md); setAmount(""); tx.reset(); }}>
                {mode === md && <m.span layoutId="ticket-tab" className="pillbg" transition={exact} />}
                {md === "deposit" ? "Deposit" : "Withdraw"}
              </button>
            ))}
          </div>
        )}

        {showTracker ? (
          <Tracker label={receipt || tx.state.phase === "confirmed" ? "Done" : mode === "deposit" ? `Depositing ${formatAmount(calc.value)} USDC` : `Withdrawing`} state={tx.state} />
        ) : (
          <>
            <div className="row-gap" style={{ justifyContent: "space-between" }}>
              {mode === "withdraw" ? (
                <span className="row-gap" style={{ gap: 10 }}>
                  <span style={{ fontWeight: 700 }}>Amount in</span>
                  <span className="unit" role="group" aria-label="Amount in">
                    <button aria-pressed={unit === "usdc"} onClick={() => { setUnit("usdc"); setAmount(""); }}>USDC</button>
                    <button aria-pressed={unit === "shares"} onClick={() => { setUnit("shares"); setAmount(""); }}>Shares</button>
                  </span>
                </span>
              ) : (
                <label htmlFor={`amt-${mode}`} style={{ fontWeight: 700, fontSize: 17 }}>You pay</label>
              )}
              {address && (
                <span className="row-gap" style={{ gap: 8, fontSize: 14 }}>
                  <span className="muted">{balanceHint}</span>
                  <button className="max" onClick={max}>MAX</button>
                </span>
              )}
            </div>

            <div className={`field${over ? " bad" : ""}`} style={fit(amount || "0.00", 38, 7)}>
              <input
                id={`amt-${mode}`}
                aria-label={mode === "deposit" ? "USDC to deposit" : unit === "usdc" ? "USDC to withdraw" : "Shares to hand back"}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); if (tx.state.phase !== "idle") tx.reset(); }}
              />
              <span className="chip" style={{ background: inUnit === "USDC" ? "var(--sky)" : "var(--sun)" }}>{inUnit}</span>
            </div>
            <div className="swap" aria-hidden="true"><span style={{ background: mode === "deposit" ? "var(--sun)" : "var(--tang)" }}>↓</span></div>
            <div className="field out" style={fit(formatAmount(outValue), 38, 7)}>
              <span className="value">{formatAmount(outValue)}</span>
              <span className="chip" style={{ background: outUnit === "USDC" ? "var(--sky)" : "var(--sun)" }}>{outUnit}</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="pv"><span className="muted">Rate</span><b>1 share = {S === 0n ? "1.00" : formatAmount(mulDivFloor(10_000_000n, A, S))} USDC</b></div>
              {mode === "withdraw" && <div className="pv"><span className="muted">Sent to</span><b>your wallet</b></div>}
              <div className="pv"><span className="muted">Network fee</span><span>Shown by your wallet</span></div>
            </div>
            <p className="formula" style={{ fontSize: 13 }}>{calc.formula}</p>

            {setupErr && <div className="notice bad">{setupErr}</div>}
            {setupTx.state.error && !setupTx.state.error.cancelled && <ErrorNote error={setupTx.state.error} />}
            <TxOutcome state={tx.state} onReset={() => tx.reset()} />

            <Btn size="lg" block onClick={action.onClick} href={action.href} external={!!action.href} disabled={action.disabled}>
              <m.span key={action.label} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                {action.label}
              </m.span>
            </Btn>
            {action.href && <p className="muted" style={{ fontSize: 13, textAlign: "center" }}>On Circle's page choose Stellar Testnet and paste your address. We'll notice when it arrives.</p>}
          </>
        )}
      </section>

      {receipt && tx.state.phase === "confirmed" && (
        <Receipt
          title={receipt.mode === "deposit" ? `${formatAmount(receipt.assets)} USDC in` : `${formatAmount(receipt.assets)} USDC out`}
          hash={receipt.hash}
          action={<Btn size="sm" variant="white" onClick={newOne}>{receipt.mode === "deposit" ? "New deposit" : "New withdrawal"}</Btn>}
        >
          <Line k={receipt.mode === "deposit" ? "Shares received" : "Shares handed back"} v={<b>{formatAmount(receipt.shares)}</b>} />
          <Line
            k="Your shares"
            v={<>{formatAmount(receipt.sharesBefore)} → <b>{formatAmount(receipt.mode === "deposit" ? receipt.sharesBefore + receipt.shares : receipt.sharesBefore - receipt.shares)}</b></>}
          />
          {receipt.event && <Line k="Vault after" v={`${formatAmount(receipt.event.totalAssets)} USDC · ${formatAmount(receipt.event.totalShares)} shares`} />}
          {receipt.event && <Line k="Ledger" v={<span className="mono">{receipt.event.ledger.toLocaleString("en-US")}</span>} />}
        </Receipt>
      )}
    </div>
  );
}
