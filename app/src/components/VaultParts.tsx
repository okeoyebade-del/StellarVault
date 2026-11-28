import { m } from "motion/react";
import { FAUCET_URL, KNOWN_TX, txUrl } from "../config";
import { formatAmount, percent, shortAddr } from "../lib/amount";
import { pop, reveal } from "../lib/motion";
import { fit } from "../lib/fit";
import type { VaultEvent } from "../lib/stellar";
import { useVault } from "../state/vault";
import { useWallet } from "../state/wallet";
import { Star } from "./Brand";
import { Digits } from "./Digits";
import { Btn, Sk } from "./Ui";

/** Net shares per holder, reconstructed from the event log. */
export function holdersFrom(events: VaultEvent[] | null) {
  const m = new Map<string, bigint>();
  for (const e of [...(events ?? [])].reverse()) m.set(e.owner, (m.get(e.owner) ?? 0n) + (e.kind === "deposit" ? e.shares : -e.shares));
  return [...m.entries()].filter(([, v]) => v > 0n);
}

export function PositionCard({ compact = false }: { compact?: boolean }) {
  const { position, totals } = useVault();
  return (
    <m.section className="position" aria-label="Your position" {...reveal}>
      <m.span className="deco" style={{ right: -36, top: -40 }} animate={{ rotate: 360 }} transition={{ duration: 18, ease: "linear", repeat: Infinity }}>
        <Star size={compact ? 120 : 170} />
      </m.span>
      {!compact && (
        <svg className="deco" width="90" height="90" viewBox="0 0 90 90" aria-hidden="true" style={{ right: 120, bottom: -34 }}>
          <circle cx="45" cy="45" r="40" fill="#CDBEFF" stroke="#121212" strokeWidth="3" />
        </svg>
      )}
      <p className="cap" style={{ position: "relative" }}>Your position</p>
      <p style={{ marginTop: 12, fontSize: 17, fontWeight: 600, position: "relative" }}>You can withdraw</p>
      <p className="big" style={{ position: "relative", marginTop: 2, ...fit(position ? formatAmount(position.assets) : "0.00", 88, 6) }}>
        {position ? <Digits text={formatAmount(position.assets)} delay={0} /> : <Sk w="4ch" />} <span style={{ fontSize: 26, letterSpacing: 0 }}>USDC</span>
      </p>
      <div className="row-gap" style={{ marginTop: 18, position: "relative", gap: 10 }}>
        <span className="chip">{position ? `${formatAmount(position.shares)} shares` : <Sk />}</span>
        <span className="chip">{position && totals ? `${percent(position.shares, totals.totalShares)} of the vault` : <Sk />}</span>
      </div>
      {!compact && (
        <div className="row-gap" style={{ marginTop: 24, position: "relative" }}>
          <Btn variant="ink" href="#/deposit">↓ Deposit</Btn>
          <Btn variant="white" href="#/withdraw">↑ Withdraw</Btn>
        </div>
      )}
    </m.section>
  );
}

export function VaultTiles() {
  const { totals, events } = useVault();
  const holders = holdersFrom(events).length;
  const matches = totals ? totals.tokenBalance >= totals.totalAssets : null;
  const tiles = [
    { cap: "Vault holds", value: totals ? formatAmount(totals.totalAssets) : null, sub: "USDC", bg: "var(--sky)" },
    { cap: "Shares issued", value: totals ? formatAmount(totals.totalShares) : null, sub: events ? `across ${holders} holder${holders === 1 ? "" : "s"}` : "…", bg: "var(--surface)" },
    { cap: "1 share", value: "1.00", sub: "USDC, fixed", bg: "var(--lilac)" },
    { cap: "Books", value: matches === null ? null : matches ? "Match" : "Off", sub: totals ? `token ${formatAmount(totals.tokenBalance)} = recorded ${formatAmount(totals.totalAssets)}` : "…", bg: matches === false ? "var(--coral)" : "var(--mint)" },
  ];
  return (
    <section className="tiles" aria-label="Vault totals">
      {tiles.map((t, i) => (
        <m.div key={t.cap} className="tile" style={{ background: t.bg }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...pop, delay: 0.06 * i }}>
          <span className="cap">{t.cap}</span>
          <b style={fit(t.value ?? "0.00", 30, 7)}>{t.value === null ? <Sk w="4ch" /> : t.cap === "Vault holds" || t.cap === "Shares issued" ? <Digits text={t.value} /> : t.value}</b>
          <span style={{ fontSize: 14 }}>{t.sub}</span>
        </m.div>
      ))}
    </section>
  );
}

export function Ownership() {
  const { position, totals, events } = useVault();
  const holders = holdersFrom(events);
  const S = totals?.totalShares ?? 0n;
  const mine = position?.shares ?? 0n;
  const frac = S > 0n ? Number((mine * 10000n) / S) / 10000 : 0;
  const C = 2 * Math.PI * 48;
  return (
    <div className="card" style={{ flex: "1 1 260px", padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
      <p className="cap">Who owns the vault</p>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`You own ${percent(mine, S)} of the vault`}>
          <circle cx="66" cy="66" r="48" fill="none" stroke="#121212" strokeWidth="30" />
          <circle cx="66" cy="66" r="48" fill="none" stroke="#FFB36B" strokeWidth="24" />
          <m.circle cx="66" cy="66" r="48" fill="none" stroke="#FFD43B" strokeWidth="24" transform="rotate(-90 66 66)" strokeDasharray={`${C} ${C}`} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - frac) }} transition={{ type: "spring", stiffness: 120, damping: 24 }} />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 15 }}>
          <span className="row-gap" style={{ gap: 8 }}><span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 4, background: "var(--sun)", border: "2.5px solid var(--ink)" }} /><b>You · {percent(mine, S)}</b></span>
          <span className="row-gap" style={{ gap: 8 }}><span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 4, background: "var(--tang)", border: "2.5px solid var(--ink)" }} />{Math.max(0, holders.length - (mine > 0n ? 1 : 0))} other holder(s)</span>
        </div>
      </div>
    </div>
  );
}

export function FormulaCard() {
  return (
    <div className="card" style={{ flex: "1.4 1 300px", padding: 22, display: "flex", flexDirection: "column", gap: 10, background: "var(--ink)", color: "#fff", position: "relative", overflow: "hidden" }}>
      <svg width="160" height="40" viewBox="0 0 160 40" aria-hidden="true" style={{ position: "absolute", right: 16, bottom: 16 }}>
        <path d="M4 20c12-16 24 16 36 0s24 16 36 0 24 16 36 0 24 16 36 0" fill="none" stroke="#FFD43B" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <p className="cap" style={{ color: "var(--lilac)" }}>The share formula</p>
      <p className="mono" style={{ fontSize: 26, lineHeight: "34px", fontWeight: 700, marginTop: 4 }}>s = ⌊ a × S ÷ A ⌋</p>
      <p style={{ fontSize: 14, lineHeight: "21px", color: "#D9D6E8", maxWidth: 360 }}>Shares you get = your USDC × shares issued ÷ USDC held, rounded down. The first deposit is 1 : 1.</p>
    </div>
  );
}

/** First-run checklist, shown until the wallet can actually deposit. */
export function SetupChecklist() {
  const { address } = useWallet();
  const { account, position } = useVault();
  if (!address || !account) return null;
  const steps = [
    { done: true, title: "Wallet connected", sub: "Connecting only shares your address." },
    { done: account.exists, title: "Get free test XLM", sub: "Pays the tiny network fees. The deposit button can do this for you." },
    { done: account.hasTrustline, title: "Turn on USDC in your wallet", sub: "One-time setup so your wallet can hold USDC. It moves no money." },
    { done: account.usdc > 0n || (position?.shares ?? 0n) > 0n, title: "Get free test USDC", sub: "From Circle's faucet: choose Stellar Testnet and paste your address." },
  ];
  if (steps.every((s) => s.done)) return null;
  return (
    <m.section className="card" aria-label="Getting started" {...reveal}>
      <div style={{ padding: "18px 18px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h2 className="disp" style={{ fontSize: 24 }}>Finish setting up</h2>
        <span className="cap">{steps.filter((s) => s.done).length} of {steps.length} done</span>
      </div>
      {steps.map((s, i) => (
        <div key={s.title} style={{ display: "grid", gridTemplateColumns: "44px minmax(0,1fr) auto", gap: 14, alignItems: "center", padding: "14px 18px", borderTop: "2.5px solid var(--ink)" }}>
          <span style={{ width: 44, height: 44, borderRadius: 12, border: "3px solid var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", font: "800 18px var(--display)", background: s.done ? "var(--ink)" : "var(--surface)", color: s.done ? "#fff" : "var(--ink)" }}>{s.done ? "✓" : i + 1}</span>
          <div><b>{s.title}</b><p className="muted" style={{ fontSize: 14, marginTop: 2 }}>{s.sub}</p></div>
          {!s.done && i === 3 ? <Btn size="sm" href={FAUCET_URL} external>Open faucet ↗</Btn> : <span />}
        </div>
      ))}
    </m.section>
  );
}

export function ActivityTable({ mineOnly = true, limit }: { mineOnly?: boolean; limit?: number }) {
  const { address } = useWallet();
  const { events } = useVault();
  const rows = (events ?? []).filter((e) => !mineOnly || e.owner === address).slice(0, limit);
  const cols = "90px 120px minmax(0,1fr) 90px 110px";
  const net = rows.reduce((acc, e) => acc + (e.kind === "deposit" ? e.shares : -e.shares), 0n);
  return (
    <div className="card table activity">
      <div style={{ minWidth: 620 }}>
        <div className="trow head cap" style={{ gridTemplateColumns: cols }}><span>Date</span><span>Type</span><span>Detail</span><span style={{ textAlign: "right" }}>Shares</span><span /></div>
        {events === null && <div className="trow" style={{ gridTemplateColumns: "1fr" }}><Sk w="60%" /></div>}
        {events !== null && rows.length === 0 && <div className="trow" style={{ gridTemplateColumns: "1fr" }}><span className="muted">No activity yet. Your first deposit will show up here with its receipt.</span></div>}
        {rows.map((e) => (
          <m.div key={e.id} className="trow" style={{ gridTemplateColumns: cols }} initial={{ opacity: 0, y: -8, backgroundColor: "#FFF3B8" }} animate={{ opacity: 1, y: 0, backgroundColor: "#FFFFFF" }} transition={{ ...pop, backgroundColor: { duration: 1.2 } }}>
            <span>{new Date(e.time).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
            <span><span className={`pill ${e.kind === "deposit" ? "in" : "out"}`}>{e.kind === "deposit" ? "Deposit" : "Withdraw"}</span></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
              <span>
                {formatAmount(e.assets)} USDC {e.kind === "deposit" ? "in" : e.receiver && e.receiver !== e.owner ? `to ${shortAddr(e.receiver)}` : "out"} · vault now {formatAmount(e.totalAssets)}
              </span>
              {e.hash === KNOWN_TX.incident && <a className="flag" href="#/security">⚠ Test-setup incident · read note</a>}
            </span>
            <span style={{ textAlign: "right", fontWeight: 700 }}>{e.kind === "deposit" ? "+" : "−"}{formatAmount(e.shares)}</span>
            <a className="rec" href={txUrl(e.hash)} target="_blank" rel="noreferrer" style={{ justifySelf: "end" }}>Record ↗</a>
          </m.div>
        ))}
        {mineOnly && rows.length > 1 && !limit && (
          <div className="tfoot"><span>Your shares now</span><span className="mono" style={{ fontSize: 15 }}>{formatAmount(net)} from {rows.length} entries</span></div>
        )}
      </div>
    </div>
  );
}

export function WelcomeCard() {
  const { connect, connecting } = useWallet();
  return (
    <m.section {...reveal} style={{ position: "relative", overflow: "hidden", background: "var(--lilac)", border: "3px solid var(--ink)", borderRadius: 22, boxShadow: "6px 6px 0 var(--ink)", padding: "34px 34px 30px" }}>
      <m.span className="deco" style={{ right: 26, top: 22 }} animate={{ rotate: [-6, 6, -6] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>
        <Star size={150} fill="#FFD43B" />
      </m.span>
      <svg className="deco" width="140" height="70" viewBox="0 0 140 70" aria-hidden="true" style={{ right: 150, bottom: -6 }}>
        <path d="M0 70a70 70 0 0 1 140 0z" fill="#8EF0C6" stroke="#121212" strokeWidth="3" />
      </svg>
      <p className="cap" style={{ position: "relative" }}>Welcome</p>
      <h2 className="disp" style={{ fontSize: 52, lineHeight: "54px", maxWidth: 520, marginTop: 12, position: "relative" }}>Park USDC. Get shares. Check every number.</h2>
      <p style={{ marginTop: 16, fontSize: 18, lineHeight: "28px", maxWidth: 520, position: "relative" }}>Shares follow a published formula, and every move is on the public Stellar record. Withdraw any time.</p>
      <div className="row-gap" style={{ marginTop: 26, position: "relative" }}>
        <Btn onClick={connect} disabled={connecting}>{connecting ? "Connecting…" : "Connect wallet"}</Btn>
        <Btn variant="white" href="#/docs">How it works</Btn>
      </div>
    </m.section>
  );
}
