import { m } from "motion/react";
import { useState } from "react";
import { KNOWN_TX, NETWORK_PASSPHRASE, REPO_URL, USDC_ID, USDC_ISSUER, VAULT_ID, WASM_HASH, contractUrl, txUrl } from "../config";
import { formatAmount, mulDivFloor, shortAddr, shortHash } from "../lib/amount";
import { explain, type Explained } from "../lib/errors";
import { pop, reveal } from "../lib/motion";
import { fit } from "../lib/fit";
import { prepareForeignRedeem, simulateRedeem } from "../lib/stellar";
import { useTx } from "../state/useTx";
import { useVault } from "../state/vault";
import { useWallet } from "../state/wallet";
import { Squiggle } from "../components/Brand";
import { Shell } from "../components/Shell";
import { Ticket } from "../components/Ticket";
import { Tracker } from "../components/TxFlow";
import { Btn, CopyButton, ErrorNote, Sk } from "../components/Ui";
import { Faq } from "../components/Faq";
import { ActivityTable, FormulaCard, Ownership, PositionCard, SetupChecklist, VaultTiles, WelcomeCard, holdersFrom } from "../components/VaultParts";

export function VaultPage() {
  const { address } = useWallet();
  return (
    <Shell route="vault" title="Vault" sub={address ? "Your USDC, your shares, and every number you can check." : "Browse freely. Connect a wallet when you're ready to deposit."}>
      <div className="split">
        <div className="grow">
          {address ? <PositionCard /> : <WelcomeCard />}
          <SetupChecklist />
          <VaultTiles />
          <section className="row-gap" style={{ gap: 28, alignItems: "stretch" }}>
            {address && <Ownership />}
            <FormulaCard />
          </section>
          {address && (
            <section aria-label="Your activity">
              <div className="row-gap" style={{ justifyContent: "space-between", marginBottom: 14 }}>
                <h2 className="disp" style={{ fontSize: 26 }}>Your activity</h2>
                <a href="#/ledger" style={{ fontWeight: 700 }}>Whole ledger →</a>
              </div>
              <ActivityTable />
            </section>
          )}
        </div>
        <div className="side sticky"><Ticket /></div>
      </div>
    </Shell>
  );
}

export function DepositPage() {
  return (
    <Shell route="deposit" title="Deposit" sub="Put USDC in, get vault shares back by the published formula.">
      <div className="split">
        <div className="side" style={{ maxWidth: 480, flexBasis: 440 }}><Ticket initialMode="deposit" fixedMode /></div>
        <div className="grow"><PositionCard compact /><SetupChecklist /><HowSharesCard /><OnlyYouCard /></div>
      </div>
    </Shell>
  );
}

export function WithdrawPage() {
  return (
    <Shell route="withdraw" title="Withdraw" sub="Hand back shares and get USDC, any time.">
      <div className="split">
        <div className="side" style={{ maxWidth: 480, flexBasis: 440 }}><Ticket initialMode="withdraw" fixedMode /></div>
        <div className="grow">
          <PositionCard compact />
          <div className="card" style={{ padding: 22, background: "var(--mint)", position: "relative", overflow: "hidden" }}>
            <svg className="deco" width="110" height="110" viewBox="0 0 110 110" aria-hidden="true" style={{ right: -24, top: -24 }}><circle cx="55" cy="55" r="50" fill="#FFFFFF" stroke="#121212" strokeWidth="3" /><circle cx="55" cy="55" r="26" fill="#FFD43B" stroke="#121212" strokeWidth="3" /></svg>
            <p className="cap">Two ways to ask</p>
            <p style={{ marginTop: 10, fontWeight: 700 }}>Amount in shares</p>
            <p style={{ fontSize: 14, maxWidth: 320 }}>You choose the shares; the USDC is rounded down.</p>
            <p style={{ marginTop: 10, fontWeight: 700 }}>Amount in USDC</p>
            <p style={{ fontSize: 14, maxWidth: 320 }}>You choose the exact USDC; the shares are rounded up. Either way the vault never pays out more than your shares are worth.</p>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function HowSharesCard() {
  const { totals } = useVault();
  return (
    <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
      <p className="cap">How your shares are worked out</p>
      <p>The vault holds <b>{totals ? formatAmount(totals.totalAssets) : <Sk />} USDC</b> for <b>{totals ? formatAmount(totals.totalShares) : <Sk />} shares</b>.</p>
      <p className="formula">shares = your USDC × {totals ? formatAmount(totals.totalShares) : "S"} ÷ {totals ? formatAmount(totals.totalAssets) : "A"}</p>
      <p className="muted" style={{ fontSize: 14 }}>Rounded down to 7 decimals, so remainders stay in the vault. An empty vault mints 1 share per USDC.</p>
    </section>
  );
}

function OnlyYouCard() {
  return (
    <section className="card" style={{ padding: 22, background: "var(--lilac)", display: "flex", gap: 16, alignItems: "flex-start" }}>
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}><rect x="4" y="14" width="32" height="22" rx="5" fill="#FFFFFF" stroke="#121212" strokeWidth="3" /><path d="M12 14v-4a8 8 0 0 1 16 0v4" fill="none" stroke="#121212" strokeWidth="3" /></svg>
      <div><p style={{ fontWeight: 700 }}>Only you can take it out</p><p style={{ fontSize: 14, lineHeight: "21px", marginTop: 4 }}>Your wallet signs every deposit and withdrawal. Nobody else, including this app, can move your shares.</p></div>
    </section>
  );
}

type Filter = "all" | "mine" | "deposit" | "withdraw";

export function LedgerPage() {
  const { address } = useWallet();
  const { events, totals } = useVault();
  const [filter, setFilter] = useState<Filter>("all");
  const all = events ?? [];
  const rows = all.filter((e) => (filter === "mine" ? e.owner === address : filter === "all" ? true : e.kind === filter));
  const ins = all.filter((e) => e.kind === "deposit").reduce((a, e) => a + e.assets, 0n);
  const outs = all.filter((e) => e.kind === "withdraw").reduce((a, e) => a + e.assets, 0n);
  const cols = "130px 130px minmax(0,1.3fr) 90px 90px 110px 120px";
  return (
    <Shell route="ledger" title="Ledger" sub="Every deposit and withdrawal by every holder, read from the contract.">
      <section className="tiles">
        <div className="tile" style={{ background: "var(--surface)" }}><span className="cap">Entries</span><b>{events ? all.length : <Sk />}</b></div>
        <div className="tile" style={{ background: "var(--sky)" }}><span className="cap">Deposits</span><b style={fit(formatAmount(ins), 30, 7)}>{events ? `${formatAmount(ins)}` : <Sk />}</b><span style={{ fontSize: 14 }}>USDC</span></div>
        <div className="tile" style={{ background: "var(--tang)" }}><span className="cap">Withdrawals</span><b style={fit(formatAmount(outs), 30, 7)}>{events ? `${formatAmount(outs)}` : <Sk />}</b><span style={{ fontSize: 14 }}>USDC</span></div>
        <div className="tile" style={{ background: "var(--mint)" }}><span className="cap">Vault now</span><b style={fit(totals ? formatAmount(totals.totalAssets) : "0.00", 30, 7)}>{totals ? formatAmount(totals.totalAssets) : <Sk />}</b><span style={{ fontSize: 14 }}>USDC</span></div>
      </section>
      <div className="row-gap" style={{ justifyContent: "space-between" }}>
        <div className="filters" role="group" aria-label="Filter">
          {(["all", "mine", "deposit", "withdraw"] as Filter[]).map((f) => (
            <button key={f} aria-pressed={filter === f} disabled={f === "mine" && !address} title={f === "mine" && !address ? "Connect a wallet to filter" : undefined} onClick={() => setFilter(f)}>
              {f === "all" ? "Everyone" : f === "mine" ? (address ? "Only mine" : "Connect to filter") : f === "deposit" ? "Deposits" : "Withdrawals"}
            </button>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 14 }}>Each record opens on Stellar Expert.</span>
      </div>
      <section className="card table ledger">
        <div style={{ minWidth: 960 }}>
          <div className="trow head cap" style={{ gridTemplateColumns: cols }}><span>When (UTC)</span><span>Type</span><span>Who</span><span style={{ textAlign: "right" }}>USDC</span><span style={{ textAlign: "right" }}>Shares</span><span style={{ textAlign: "right" }}>Vault after</span><span style={{ textAlign: "right" }}>Record</span></div>
          {events === null && <div className="trow" style={{ gridTemplateColumns: "1fr" }}><Sk w="50%" /></div>}
          {events !== null && rows.length === 0 && <div className="trow" style={{ gridTemplateColumns: "1fr" }}><span className="muted">Nothing here yet.</span></div>}
          {rows.map((e) => (
            <m.div key={e.id} className="trow" style={{ gridTemplateColumns: cols }} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={pop}>
              <span>{new Date(e.time).toISOString().slice(5, 16).replace("T", " ")}</span>
              <span><span className={`pill ${e.kind === "deposit" ? "in" : "out"}`}>{e.kind === "deposit" ? "Deposit" : "Withdraw"}</span></span>
              <span style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                <span className="mono">
                  {shortAddr(e.owner)}
                  {e.receiver && e.receiver !== e.owner && ` → ${shortAddr(e.receiver)}`}
                  {e.owner === address && <span className="you">You</span>}
                </span>
                {e.hash === KNOWN_TX.incident && <a className="flag" href="#/security">⚠ Test-setup incident · read note</a>}
              </span>
              <span data-label="USDC " style={{ textAlign: "right" }}>{formatAmount(e.assets)}</span>
              <span data-label="Shares " style={{ textAlign: "right" }}>{formatAmount(e.shares)}</span>
              <b data-label="Vault after " style={{ textAlign: "right" }}>{formatAmount(e.totalAssets)}</b>
              <a className="rec mono" href={txUrl(e.hash)} target="_blank" rel="noreferrer" style={{ justifySelf: "end" }}>{shortHash(e.hash)} ↗</a>
            </m.div>
          ))}
          {events !== null && (
            <div className="tfoot">
              <span>{formatAmount(ins)} in − {formatAmount(outs)} out = {formatAmount(ins - outs)} USDC {totals && ins - outs === totals.totalAssets ? "✓ matches the vault" : ""}</span>
              <span className="muted" style={{ fontWeight: 500 }}>Refused attempts change nothing, so they're on the Security page.</span>
            </div>
          )}
        </div>
      </section>
    </Shell>
  );
}

export function SecurityPage() {
  const { address } = useWallet();
  const { position, events, refresh } = useVault();
  const attack = useTx();
  const [simResult, setSimResult] = useState<Explained | "allowed" | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const target = holdersFrom(events).find(([who]) => who !== address);

  const runSim = async () => {
    if (!address) return;
    setSimBusy(true);
    try {
      const r = await simulateRedeem(address, (position?.shares ?? 0n) + 1n);
      setSimResult(r.ok ? "allowed" : explain(r.raw));
    } catch (e) {
      setSimResult(explain(e));
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <Shell route="security" title="Security" sub="The contract decides what's allowed. Here's what it has refused.">
      <section className="row-gap" style={{ gap: 24, alignItems: "stretch" }}>
        {[
          { h: "Someone tried to withdraw another holder's shares", p: "Only the owner's own signature can release their shares. This wallet wasn't the owner, so nothing moved.", hash: KNOWN_TX.rejectedAuth },
          { h: "Someone tried to hand back more shares than they had", p: "The vault checks every balance first. It said \"not enough shares\" and every balance stayed the same.", hash: KNOWN_TX.rejectedOver },
        ].map((c, i) => (
          <m.div key={c.hash} className="card" style={{ flex: "1 1 380px", position: "relative", padding: 24, display: "flex", flexDirection: "column", gap: 10 }} {...reveal}>
            <m.span className="stamp no" style={{ position: "absolute", right: 20, top: 20 }} initial={{ scale: 1.6, rotate: -14, opacity: 0 }} whileInView={{ scale: 1, rotate: 5, opacity: 1 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 300, damping: 34, delay: 0.2 + i * 0.1 }}>REJECTED</m.span>
            <span className="cap">Refused by the network</span>
            <h2 className="disp" style={{ fontSize: 24, lineHeight: "28px", maxWidth: 360 }}>{c.h}</h2>
            <p className="muted">{c.p}</p>
            <a className="rec" href={txUrl(c.hash)} target="_blank" rel="noreferrer" style={{ alignSelf: "flex-start" }}>See the public record ↗</a>
          </m.div>
        ))}
      </section>

      <m.section {...reveal} style={{ position: "relative", overflow: "hidden", background: "var(--sky)", border: "3px solid var(--ink)", borderRadius: 20, boxShadow: "6px 6px 0 var(--ink)", padding: 26 }}>
        <Squiggle color="#121212" style={{ position: "absolute", right: 24, top: 22, width: 120 }} />
        <p className="cap">Try it yourself</p>
        <h2 className="disp" style={{ fontSize: 30, lineHeight: "34px", margin: "8px 0 18px" }}>Poke the vault and watch it say no</h2>
        <div className="row-gap" style={{ gap: 18, alignItems: "stretch" }}>
          <div className="card" style={{ flex: "1 1 320px", padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <b>Ask for more than you own</b>
            <p className="muted" style={{ fontSize: 14 }}>Free. We ask the network what would happen; nothing is sent.</p>
            <Btn variant="white" size="sm" onClick={address ? runSim : undefined} disabled={!address || simBusy}>{!address ? "Connect a wallet first" : simBusy ? "Asking…" : "Run the check"}</Btn>
            {simResult === "allowed" && <div className="notice bad">Unexpected: the contract would allow this. Please report it.</div>}
            {simResult && simResult !== "allowed" && <div className="notice"><b>The contract said no:</b> {simResult.title}</div>}
          </div>
          <div className="card" style={{ flex: "1 1 320px", padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <b>Try to take someone else's shares</b>
            <p className="muted" style={{ fontSize: 14 }}>Sends a real attempt to redeem {target ? `${shortAddr(target[0])}'s shares` : "another holder's shares"}. The network should refuse it. Costs a tiny fee in test XLM.</p>
            {attack.state.phase === "idle" || attack.state.phase === "cancelled" ? (
              <Btn size="sm" onClick={address && target ? () => attack.run(address, () => prepareForeignRedeem(address, target[0], target[1]), () => refresh()) : undefined} disabled={!address || !target}>
                {!address ? "Connect a wallet first" : !target ? "No other holder to try" : "Send the attempt"}
              </Btn>
            ) : attack.state.phase === "failed" ? (
              <div className="notice" style={{ background: "var(--coral)", display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <span><b>Refused, as expected.</b> {attack.state.error?.title} {attack.state.hash && <a className="rec" href={txUrl(attack.state.hash)} target="_blank" rel="noreferrer">See the record ↗</a>}</span>
                <span className="stamp no" style={{ transform: "rotate(5deg)" }}>REJECTED</span>
              </div>
            ) : attack.state.phase === "confirmed" ? (
              <div className="notice bad">This should never succeed. Please report it with the record: {attack.state.hash && <a href={txUrl(attack.state.hash)}>{shortHash(attack.state.hash)}</a>}</div>
            ) : (
              <Tracker label="Attempting a foreign withdrawal" state={attack.state} />
            )}
            {attack.state.phase === "cancelled" && attack.state.error && <ErrorNote error={attack.state.error} />}
          </div>
        </div>
      </m.section>

      <section className="card" style={{ padding: "20px 24px", display: "flex", gap: 16, alignItems: "flex-start", borderStyle: "dashed" }}>
        <span className="pill" style={{ background: "var(--tang)", flexShrink: 0 }}>Note</span>
        <p style={{ fontSize: 15, lineHeight: "23px" }}><b>About the flagged withdrawal in the ledger.</b> During testing, our test tool held the owner's key and signed with it, so the contract correctly allowed it. The funds were returned and re-deposited, and the attempt was repeated with only the other wallet's key. That one was refused (above).</p>
      </section>

      <section>
        <h2 className="disp" style={{ fontSize: 24, marginBottom: 14 }}>Technical details <span className="muted" style={{ fontFamily: "var(--body)", fontWeight: 500, fontSize: 15, letterSpacing: 0 }}>for checking</span></h2>
        <div className="card table">
          <div style={{ minWidth: 760 }}>
            {[
              ["Vault contract", VAULT_ID, contractUrl(VAULT_ID)],
              ["USDC token contract", USDC_ID, contractUrl(USDC_ID)],
              ["USDC issuer (Circle)", USDC_ISSUER, ""],
              ["Contract code hash", WASM_HASH, ""],
              ["Network", `Stellar Testnet · ${NETWORK_PASSPHRASE}`, ""],
              ["Source code", REPO_URL || "Link added on publish", REPO_URL],
            ].map(([k, v, href], i) => (
              <div key={k} className={`trow${i === 0 ? " head" : ""}`} style={{ gridTemplateColumns: "200px minmax(0,1fr) 130px" }}>
                <span className="muted">{k}</span>
                {href ? <a className="mono rec" href={href} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all" }}>{v}</a> : <span className="mono" style={{ wordBreak: "break-all" }}>{v}</span>}
                <span style={{ justifySelf: "end" }}>{k !== "Network" && v && !v.startsWith("Link") && <CopyButton text={v} />}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function DocsPage() {
  const { totals } = useVault();
  const A = totals?.totalAssets ?? 0n;
  const S = totals?.totalShares ?? 0n;
  const example = 30_000_000n;
  const exShares = S === 0n ? example : mulDivFloor(example, S, A);
  return (
    <Shell route="docs" title="How it works" sub="Three steps, one formula, and every move on the public record.">
      <section className="tiles grid3" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
        {[
          ["1", "Deposit USDC", "Your wallet shows the amount and asks you to approve. Nothing else can move.", "var(--sky)"],
          ["2", "Get shares", "The contract mints shares by the formula below and prints you a receipt.", "var(--sun)"],
          ["3", "Withdraw any time", "Hand back shares for USDC. Only your own signature can do it.", "var(--mint)"],
        ].map(([n, h, p, bg], i) => (
          <m.div key={n} className="block" style={{ background: bg }} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ ...pop, delay: i * 0.08 }}>
            <span className="num-dot">{n}</span>
            <h2 className="disp" style={{ fontSize: 26, margin: "16px 0 8px" }}>{h}</h2>
            <p>{p}</p>
          </m.div>
        ))}
      </section>
      <m.section className="card" style={{ padding: 32, position: "relative", overflow: "hidden" }} {...reveal}>
        <svg className="deco" width="200" height="200" viewBox="0 0 200 200" aria-hidden="true" style={{ right: -60, bottom: -70 }}><circle cx="100" cy="100" r="90" fill="#CDBEFF" stroke="#121212" strokeWidth="3" /><circle cx="100" cy="100" r="50" fill="#FFB36B" stroke="#121212" strokeWidth="3" /></svg>
        <p className="cap">The share formula</p>
        <h2 className="disp" style={{ fontSize: 34, lineHeight: "38px", margin: "8px 0 28px", maxWidth: 640 }}>How many shares a deposit gets</h2>
        <div className="row-gap" style={{ alignItems: "flex-start", gap: 16, position: "relative" }}>
          {[["s", "shares you receive", "var(--sun)"], ["=", "", ""], ["a", "USDC you deposit", "var(--sky)"], ["×", "", ""], ["S", "shares already issued", "var(--lilac)"], ["÷", "", ""], ["A", "USDC the vault holds", "var(--mint)"]].map(([t, l, bg], i) =>
            l ? (
              <m.div key={i} className="term" whileHover={{ y: -8, rotate: -6 }} transition={pop}><b style={{ background: bg }}>{t}</b><span>{l}</span></m.div>
            ) : (
              <span key={i} className="op" aria-hidden="true">{t}</span>
            ),
          )}
        </div>
        <p className="mono" style={{ marginTop: 22, fontSize: 15, fontWeight: 700, position: "relative" }}>
          Right now: {formatAmount(example)} × {formatAmount(S)} ÷ {formatAmount(A)} = {formatAmount(exShares)} shares
        </p>
        <p className="muted" style={{ marginTop: 8, position: "relative", maxWidth: 640 }}>Rounded down, so remainders stay in the vault. The very first deposit is 1 : 1. Withdrawing an exact USDC amount rounds the shares up instead, so the vault never pays out more than shares are worth.</p>
      </m.section>
      <section className="card" style={{ overflow: "hidden" }}>
        <div style={{ padding: "18px 24px" }}><h2 className="disp" style={{ fontSize: 24 }}>Questions</h2></div>
        <Faq />
      </section>
    </Shell>
  );
}
