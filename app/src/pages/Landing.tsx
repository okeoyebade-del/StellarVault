import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useState } from "react";
import { FAUCET_URL, KNOWN_TX, REPO_URL, VAULT_ID, contractUrl, txUrl } from "../config";
import { formatAmount } from "../lib/amount";
import { pop, reveal, stagger, wordUp } from "../lib/motion";
import { fit } from "../lib/fit";
import { useVault } from "../state/vault";
import { Mark, Star, Wordmark } from "../components/Brand";
import { Btn, Sk } from "../components/Ui";
import { Faq } from "../components/Faq";

const TICKER = ["Deposit USDC", "Get shares", "Withdraw any time", "Every move on the public record", "1 share = 1 USDC"];
const DOTS = ["var(--sun)", "var(--mint)", "var(--sky)", "var(--tang)", "var(--lilac)"];

export function Landing() {
  const { totals, events } = useVault();
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const drift = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -320]);
  const [logoHover, setLogoHover] = useState(false);

  const words: Array<[string, string?, number?]> = [["Park"], ["USDC.", "var(--sky)", -2], ["Get"], ["shares.", "var(--sun)", 2], ["Check"], ["every"], ["number."]];

  return (
    <div style={{ overflowX: "hidden" }}>
      <header className="site-header">
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)", alignItems: "center", gap: 24, height: 80 }}>
          <a href="#/" aria-label="StellarVault home" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", justifySelf: "start" }} onMouseEnter={() => setLogoHover(true)} onMouseLeave={() => setLogoHover(false)}>
            <Mark size={46} spinTicks={logoHover} />
            <Wordmark size={24} />
          </a>
          <nav className="site-nav" aria-label="Main">
            <a href="#how">How it works</a>
            <a href="#formula">The formula</a>
            <a href="#proof">Security</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div style={{ justifySelf: "end" }}><Btn href="#/vault" size="sm">Launch app →</Btn></div>
        </div>
      </header>

      <section className="wrap landing-hero" style={{ position: "relative", paddingBlock: "88px 112px", display: "flex", flexWrap: "wrap", gap: 64, alignItems: "center" }}>
        <m.div className="deco" style={{ left: -40, top: 26, y: drift }} animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 20, ease: "linear", repeat: Infinity }}>
          <Star size={140} fill="#CDBEFF" />
        </m.div>

        <div style={{ flex: "999 1 520px", minWidth: 0, position: "relative", zIndex: 1 }}>
          <m.span className="badge" initial={{ opacity: 0, scale: 0.6, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: -2 }} transition={pop} style={{ display: "inline-flex", alignItems: "center", gap: 10, height: 40, padding: "0 16px 0 6px", border: "3px solid var(--ink)", borderRadius: 999, background: "var(--surface)", boxShadow: "3px 3px 0 var(--ink)", fontWeight: 700, fontSize: 15 }}>
            <span className="cap" style={{ height: 26, padding: "0 10px", borderRadius: 999, background: "var(--mint)", border: "2px solid var(--ink)", display: "inline-flex", alignItems: "center", fontSize: 11 }}>New</span>
            A savings vault you can actually check
          </m.span>
          <m.h1 className="disp" aria-label="Park USDC. Get shares. Check every number." variants={stagger} initial="hidden" animate="show" style={{ marginTop: 30, fontSize: 84, lineHeight: "92px", maxWidth: 680 }}>
            {words.map(([w, bg, rot], i) => (
              <span key={i}>
                <m.span
                  aria-hidden="true"
                  className={bg ? "hl" : undefined}
                  variants={bg ? { hidden: { opacity: 0, y: "40%", rotate: -8, scale: 0.8 }, show: { opacity: 1, y: 0, rotate: rot ?? 0, scale: 1, transition: pop } } : wordUp}
                  style={{ display: "inline-block", background: bg }}
                >
                  {w}
                </m.span>{" "}
              </span>
            ))}
          </m.h1>
          <p style={{ marginTop: 30, fontSize: 21, lineHeight: "32px", maxWidth: 540 }}>
            A vault on Stellar where shares follow a published formula and every deposit and withdrawal lands on the public record. Withdraw whenever you like.
          </p>
          <div className="row-gap" style={{ marginTop: 40, gap: 14 }}>
            <Btn href="#/vault">Launch app →</Btn>
            <Btn href="#how" variant="white">See how it works</Btn>
          </div>
        </div>

        <div style={{ flex: "1 1 460px", maxWidth: 520, position: "relative", zIndex: 1 }}>
          {["✓ Books always match", "Withdraw any time"].map((t, i) => (
            <m.span
              key={t}
              className="sticker"
              style={i === 0 ? { background: "var(--mint)", left: -34, top: -22 } : { background: "var(--tang)", right: -22, bottom: -20 }}
              initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
              animate={reduce ? { opacity: 1, scale: 1, rotate: i ? 5 : -6 } : { opacity: 1, scale: 1, rotate: i ? 5 : -6, y: [0, -6, 0] }}
              transition={{ ...pop, delay: 0.7 + i * 0.2, y: { duration: 4, repeat: Infinity, ease: "easeInOut", delay: 1.3 + i } }}
            >
              {t}
            </m.span>
          ))}
          <m.div initial={{ opacity: 0, y: 40, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ ...pop, delay: 0.25 }} style={{ perspective: 1200 }}>
            <m.div className="frame" whileHover={reduce ? undefined : { rotateX: 4, rotateY: -7, y: -4 }} transition={pop} aria-label="Preview of the StellarVault app">
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", borderBottom: "3px solid var(--ink)", background: "var(--lilac)" }}>
                {["var(--coral)", "var(--sun)", "var(--mint)"].map((c) => <span key={c} aria-hidden="true" style={{ width: 14, height: 14, borderRadius: "50%", border: "2.5px solid var(--ink)", background: c }} />)}
                <span className="mono" style={{ marginLeft: 10, fontWeight: 700, fontSize: 12 }}>StellarVault · Vault</span>
              </div>
              <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16, background: "var(--ground)" }}>
                <div className="position" style={{ padding: "18px 20px", borderRadius: 16, boxShadow: "4px 4px 0 var(--ink)" }}>
                  <Star size={90} style={{ position: "absolute", right: -20, top: -20 }} />
                  <p className="cap" style={{ position: "relative" }}>Vault holds</p>
                  <p className="disp" style={{ fontSize: 54, lineHeight: "56px", marginTop: 4, position: "relative" }}>{totals ? formatAmount(totals.totalAssets) : <Sk />} <span style={{ fontSize: 18, letterSpacing: 0 }}>USDC</span></p>
                  <p style={{ fontSize: 14, fontWeight: 700, marginTop: 6, position: "relative" }}>{totals ? `${formatAmount(totals.totalShares)} shares issued` : "…"}</p>
                </div>
                <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, boxShadow: "4px 4px 0 var(--ink)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700 }}><span>You pay</span><span className="muted">USDC</span></div>
                  <div className="field" style={{ height: 56 }}><span className="value" style={{ fontSize: 28 }}>3.00</span><span className="chip" style={{ background: "var(--sky)" }}>USDC</span></div>
                  <div className="field out" style={{ height: 56 }}><span className="value" style={{ fontSize: 28 }}>3.00</span><span className="chip" style={{ background: "var(--sun)" }}>Shares</span></div>
                  <span className="btn" style={{ height: 50 }}>Deposit 3.00 USDC</span>
                </div>
              </div>
            </m.div>
          </m.div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <m.div className="track" animate={reduce ? undefined : { x: ["0%", "-50%"] }} transition={{ duration: 28, ease: "linear", repeat: Infinity }}>
          {[0, 1].map((k) => (
            <span key={k}>
              {TICKER.map((t, i) => (
                <span key={t} style={{ display: "contents" }}>{t} <b style={{ color: DOTS[i] }}>✦</b></span>
              ))}
            </span>
          ))}
        </m.div>
      </div>

      <section style={{ background: "var(--surface)", borderBottom: "3px solid var(--ink)" }}>
        <div className="wrap tiles" style={{ paddingBlock: 40 }}>
          {[
            ["Vault holds", totals ? `${formatAmount(totals.totalAssets)}` : null, "USDC", "var(--sky)"],
            ["Transactions", events ? String(events.length) : null, "deposits & withdrawals", "var(--ground)"],
            ["1 share", "1.00", "USDC, fixed", "var(--lilac)"],
            ["Books", totals ? (totals.tokenBalance >= totals.totalAssets ? "Match ✓" : "Off") : null, "checked live", "var(--mint)"],
          ].map(([cap, v, sub, bg]) => (
            <m.div key={cap} className="block" style={{ background: bg ?? undefined, padding: "20px 22px" }} {...reveal} whileHover={{ x: -3, y: -5, rotate: -1 }}>
              <p className="cap">{cap}</p>
              <p className="disp stat-num" style={{ marginTop: 6, ...fit(v ?? "0.00", 40, 7) }}>{v ?? <Sk />}</p>
              <p style={{ fontSize: 14, fontWeight: 600 }}>{sub}</p>
            </m.div>
          ))}
        </div>
      </section>

      <section id="how" className="wrap" style={{ paddingBlock: "112px 56px" }}>
        <p className="cap">How it works</p>
        <m.h2 className="disp" style={{ margin: "14px 0 44px", fontSize: 56, lineHeight: "60px", maxWidth: 760 }} {...reveal}>Three steps. All of them on the record.</m.h2>
        <div className="grid3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 24 }}>
          {[
            ["1", "Deposit USDC", "Your wallet shows the exact amount and asks you to approve. Nothing else can move.", "var(--sky)"],
            ["2", "Get shares", "The contract mints shares by a published formula and prints you a receipt.", "var(--sun)"],
            ["3", "Withdraw any time", "Hand back shares for USDC. Only your own signature can release them.", "var(--mint)"],
          ].map(([n, h, p, bg]) => (
            <m.div key={n} className="block" style={{ background: bg }} {...reveal} whileHover={{ x: -3, y: -5, rotate: -1 }}>
              <span className="num-dot">{n}</span>
              <h3 className="disp" style={{ margin: "18px 0 8px", fontSize: 28, lineHeight: "32px" }}>{h}</h3>
              <p>{p}</p>
            </m.div>
          ))}
        </div>
      </section>

      <section id="formula" className="wrap" style={{ paddingBlock: 56 }}>
        <m.div className="block" style={{ background: "var(--ink)", color: "#fff", padding: 56, display: "flex", flexWrap: "wrap", gap: 48, alignItems: "center" }} {...reveal}>
          <m.svg className="deco" width="220" height="110" viewBox="0 0 220 110" aria-hidden="true" style={{ right: -10, bottom: -14, y: drift }}>
            <path d="M0 110a110 110 0 0 1 220 0z" fill="#FFB36B" stroke="#FFFFFF" strokeWidth="3" />
          </m.svg>
          <div style={{ flex: "1 1 340px", minWidth: 0, position: "relative" }}>
            <p className="cap" style={{ color: "var(--lilac)" }}>The share formula</p>
            <h2 className="disp" style={{ margin: "14px 0 16px", fontSize: 48, lineHeight: "52px" }}>Same maths for everyone. Rounded in the vault's favour.</h2>
            <p style={{ color: "#DAD6EA", maxWidth: 440 }}>Each deposit is priced against what the vault already holds, so nobody can get more than their fair share. The very first deposit is 1 : 1.</p>
          </div>
          <div className="row-gap" style={{ flex: "1.2 1 460px", minWidth: 0, justifyContent: "center", alignItems: "flex-start", gap: 14, position: "relative" }}>
            {[["s", "shares you get", "var(--sun)"], ["=", ""], ["a", "USDC you put in", "var(--sky)"], ["×", ""], ["S", "shares out there", "var(--lilac)"], ["÷", ""], ["A", "USDC in the vault", "var(--mint)"]].map(([t, l, bg], i) =>
              l ? (
                <m.div key={i} className="term" initial={{ opacity: 0, y: 30, rotate: -6 }} whileInView={{ opacity: 1, y: 0, rotate: 0 }} viewport={{ once: true }} whileHover={{ y: -8, rotate: -6 }} transition={{ ...pop, delay: i * 0.05 }}>
                  <b style={{ background: bg, color: "var(--ink)" }}>{t}</b>
                  <span style={{ color: "#fff" }}>{l}</span>
                </m.div>
              ) : (
                <span key={i} className="op" style={{ color: "#fff" }} aria-hidden="true">{t}</span>
              ),
            )}
          </div>
        </m.div>
      </section>

      <section id="proof" className="wrap" style={{ paddingBlock: "72px 56px", display: "flex", flexWrap: "wrap", gap: 40, alignItems: "center" }}>
        <div style={{ flex: "1 1 360px", minWidth: 0 }}>
          <p className="cap">Security</p>
          <m.h2 className="disp" style={{ margin: "14px 0 16px", fontSize: 52, lineHeight: "56px" }} {...reveal}>We tried to break it. The network said no.</m.h2>
          <p style={{ maxWidth: 440 }}>The contract checks every signature and every balance itself. These attempts failed in public and changed nothing.</p>
        </div>
        <div style={{ flex: "1.2 1 460px", minWidth: 0, display: "flex", flexDirection: "column", gap: 18 }}>
          {[
            ["Taking someone else's shares", "Only the owner can sign.", KNOWN_TX.rejectedAuth, "REJECTED", "var(--coral)", "var(--surface)", 4],
            ["Withdrawing more than you own", "Balances are checked first.", KNOWN_TX.rejectedOver, "REJECTED", "var(--coral)", "var(--surface)", -3],
            ["No lock-ups, ever", "Your shares are always yours to hand back for USDC, whenever you like.", "", "ANY TIME", "var(--surface)", "var(--mint)", -4],
          ].map(([h, p, hash, st, stBg, bg, rot]) => (
            <m.div key={h as string} className="block" style={{ background: bg as string, padding: "22px 24px", display: "flex", justifyContent: "space-between", gap: 18, alignItems: "center" }} {...reveal} whileHover={{ x: -3, y: -5, rotate: -1 }}>
              <div>
                <h3 className="disp" style={{ fontSize: 24, marginBottom: 4 }}>{h}</h3>
                <p className={hash ? "muted" : undefined} style={{ fontSize: 15 }}>
                  {p} {hash && <a href={txUrl(hash as string)} target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>See the record ↗</a>}
                </p>
              </div>
              <m.span className="stamp" style={{ background: stBg as string, flexShrink: 0 }} initial={{ scale: 1.6, rotate: -14, opacity: 0.2 }} whileInView={{ scale: 1, rotate: rot as number, opacity: 1 }} viewport={{ once: true, amount: 0.6 }} transition={{ type: "spring", stiffness: 300, damping: 34 }}>
                {st}
              </m.span>
            </m.div>
          ))}
        </div>
      </section>

      <section id="faq" className="wrap" style={{ paddingBlock: "72px 56px", display: "flex", flexWrap: "wrap", gap: 40 }}>
        <div style={{ flex: "1 1 300px" }}><p className="cap">FAQ</p><h2 className="disp" style={{ marginTop: 14, fontSize: 52, lineHeight: "56px" }}>Before you dive in</h2></div>
        <m.div className="block" style={{ flex: "2 1 560px", minWidth: 0, padding: 0, background: "var(--surface)" }} {...reveal}><Faq /></m.div>
      </section>

      <section className="wrap" style={{ paddingBlock: "72px 120px" }}>
        <m.div className="block" style={{ background: "var(--sun)", padding: "64px 56px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 24 }} {...reveal}>
          <m.span className="deco" style={{ left: 40, top: -30 }} animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 20, ease: "linear", repeat: Infinity }}><Star size={120} /></m.span>
          <svg className="deco" width="120" height="120" viewBox="0 0 120 120" aria-hidden="true" style={{ right: 50, bottom: -40 }}><circle cx="60" cy="60" r="54" fill="#8EF0C6" stroke="#121212" strokeWidth="3" /></svg>
          <h2 className="disp" style={{ fontSize: 64, lineHeight: "68px", maxWidth: 760, position: "relative" }}>Your first receipt is two minutes away.</h2>
          <p style={{ fontSize: 19, position: "relative" }}>Open the app, connect a Stellar wallet, grab free test USDC, deposit.</p>
          <div className="row-gap" style={{ position: "relative", justifyContent: "center" }}>
            <Btn href="#/vault" variant="ink">Launch app →</Btn>
            <Btn href={FAUCET_URL} variant="white" external>Get test USDC ↗</Btn>
          </div>
        </m.div>
      </section>

      <footer className="footer">
        <div className="wrap" style={{ paddingBlock: "64px 28px" }}>
          <div className="row-gap" style={{ gap: 48, alignItems: "flex-start", paddingBottom: 48 }}>
            <div style={{ flex: "1.8 1 300px", display: "flex", flexDirection: "column", gap: 14 }}>
              <span className="row-gap" style={{ gap: 10 }}><Mark size={44} onDark /><Wordmark size={23} onDark /></span>
              <p style={{ maxWidth: 340, color: "#BDB8D3", fontSize: 15 }}>A USDC vault on Stellar where every share, deposit and withdrawal can be checked on the public record.</p>
            </div>
            {[
              ["Product", [["Launch app", "#/vault"], ["How it works", "#/docs"], ["Ledger", "#/ledger"], ["Security", "#/security"]]],
              ["Proof", [["Vault contract ↗", contractUrl(VAULT_ID)], ["Public ledger", "#/ledger"]]],
              ["Resources", [["Source code ↗", REPO_URL], ["Circle test faucet ↗", FAUCET_URL]]],
            ].map(([h, links]) => (
              <nav key={h as string} aria-label={h as string} style={{ flex: "1 1 150px", display: "flex", flexDirection: "column", gap: 10 }}>
                <p className="cap" style={{ color: "#9E98B8", marginBottom: 4 }}>{h as string}</p>
                {(links as string[][]).map(([l, href]) => <a key={l} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{l}</a>)}
              </nav>
            ))}
          </div>
          <div className="row-gap" style={{ justifyContent: "space-between", paddingTop: 20, borderTop: "2px solid #2E2C38", fontSize: 13, color: "#9E98B8" }}>
            <span>© 2026 StellarVault · Uses test USDC with no monetary value.</span>
            <span>We never ask for your secret key or recovery phrase.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
