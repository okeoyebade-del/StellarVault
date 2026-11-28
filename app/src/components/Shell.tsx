import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { accountUrl } from "../config";
import { formatAmount, mulDivFloor, shortAddr } from "../lib/amount";
import { exact, pop } from "../lib/motion";
import { useVault } from "../state/vault";
import { useWallet } from "../state/wallet";
import { Mark, Star, Wordmark } from "./Brand";
import { Btn, CopyButton, Sk } from "./Ui";

export type Route = "vault" | "deposit" | "withdraw" | "ledger" | "security" | "docs";

const NAV: { id: Route; label: string; glyph: string }[] = [
  { id: "vault", label: "Vault", glyph: "▦" },
  { id: "deposit", label: "Deposit", glyph: "↓" },
  { id: "withdraw", label: "Withdraw", glyph: "↑" },
  { id: "ledger", label: "Ledger", glyph: "≡" },
  { id: "security", label: "Security", glyph: "✓" },
  { id: "docs", label: "How it works", glyph: "?" },
];

function Sidebar({ route }: { route: Route }) {
  const { totals } = useVault();
  const [hover, setHover] = useState(false);
  const matches = totals ? totals.tokenBalance >= totals.totalAssets : null;
  return (
    <aside className="sidebar" aria-label="App navigation">
      <a href="#/" aria-label="StellarVault home" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
        <Mark size={44} spinTicks={hover} />
        <Wordmark size={22} />
      </a>
      <nav className="nav" aria-label="Main">
        <p className="cap muted" style={{ margin: "0 0 4px 10px" }}>Menu</p>
        {NAV.map((n) => (
          <a key={n.id} href={`#/${n.id}`} aria-current={route === n.id ? "page" : undefined}>
            <span className="gl" aria-hidden="true">{n.glyph}</span>
            {n.label}
          </a>
        ))}
      </nav>
      <div className={`health${matches === false ? " bad" : ""}`}>
        <Star size={54} fill="#FFD43B" style={{ position: "absolute", right: -12, top: -20, transform: "rotate(14deg)" }} />
        <p className="cap">Vault health</p>
        <p className="disp" style={{ fontSize: 20, lineHeight: "24px", marginTop: 8 }}>
          {matches === null ? <Sk w="8ch" /> : matches ? "Books match ✓" : "Books don't match"}
        </p>
        <p style={{ fontSize: 13, lineHeight: "19px", marginTop: 4 }}>
          {totals ? `Token balance ${formatAmount(totals.tokenBalance)} · recorded ${formatAmount(totals.totalAssets)} USDC` : "Checking the contract…"}
        </p>
      </div>
      <p className="muted" style={{ fontSize: 12, lineHeight: "17px", margin: "-12px 0 0 4px" }}>Uses test USDC with no monetary value.</p>
    </aside>
  );
}

function WalletMenu() {
  const { address, connect, disconnect, connecting } = useWallet();
  const { account } = useVault();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!address)
    return (
      <Btn size="sm" onClick={connect} disabled={connecting}>
        {connecting ? "Connecting…" : "Connect wallet"}
      </Btn>
    );
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button className="wallet-btn" aria-expanded={open} aria-haspopup="menu" aria-label={`Wallet ${shortAddr(address)}, open menu`} onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 8, background: "var(--mint)", border: "2px solid var(--ink)" }} />
        {shortAddr(address)}
        <span aria-hidden="true">▾</span>
      </button>
      <AnimatePresence>
        {open && (
          <m.div className="card menu" role="menu" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={pop}>
            <div style={{ padding: "10px 12px 12px", borderBottom: "2.5px solid var(--ink)", marginBottom: 6 }}>
              <p className="cap muted">Connected</p>
              <p className="mono" style={{ marginTop: 6, wordBreak: "break-all" }}>{address}</p>
              {account && <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>Wallet: {formatAmount(account.usdc)} USDC</p>}
              <div style={{ marginTop: 10 }}><CopyButton text={address} label="Copy address" /></div>
            </div>
            <a role="menuitem" href={accountUrl(address)} target="_blank" rel="noreferrer">View account on Stellar Expert ↗</a>
            <button role="menuitem" onClick={() => { setOpen(false); connect(); }}>Switch wallet</button>
            <button role="menuitem" style={{ color: "#B42318" }} onClick={() => { setOpen(false); disconnect(); }}>Disconnect</button>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Topbar({ title, sub }: { title: string; sub: string }) {
  const { totals } = useVault();
  const rate = totals && totals.totalShares > 0n ? formatAmount(mulDivFloor(10_000_000n, totals.totalAssets, totals.totalShares)) : "1.00";
  return (
    <div className="topbar">
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        <p className="muted sub" style={{ marginTop: 4, fontSize: 15 }}>{sub}</p>
      </div>
      <div className="row-gap">
        <span className="chip rate" style={{ height: 44, font: "700 13px var(--mono)" }}>
          <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--sky)", border: "2px solid var(--ink)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>$</span>
          1 share = {rate} USDC
        </span>
        <WalletMenu />
      </div>
    </div>
  );
}

function TabBar({ route }: { route: Route }) {
  return (
    <nav className="tabbar" aria-label="App">
      {NAV.map((n) => (
        <a key={n.id} href={`#/${n.id}`} aria-current={route === n.id ? "page" : undefined}>
          <i aria-hidden="true">{n.glyph}</i>
          {n.id === "docs" ? "Help" : n.id === "security" ? "Safety" : n.label}
        </a>
      ))}
    </nav>
  );
}

export function Shell({ route, title, sub, children }: { route: Route; title: string; sub: string; children: ReactNode }) {
  const { wrongNetwork, error } = useWallet();
  const { stale } = useVault();
  return (
    <div className="app">
      <Sidebar route={route} />
      <div className="main">
        <Topbar title={title} sub={sub} />
        {wrongNetwork && (
          <div className="banner" role="alert">
            <span aria-hidden="true">⚠</span> Your wallet is on another network. Switch it to Testnet to deposit or withdraw. Everything here stays readable.
          </div>
        )}
        {error && <div className="banner" role="alert">{error}</div>}
        {stale && <div className="banner" style={{ background: "var(--lilac)" }} role="status">Showing the last numbers we got. Couldn't reach the network just now; retrying.</div>}
        <m.main key={route} className="content" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={exact}>
          {children}
        </m.main>
      </div>
      <TabBar route={route} />
    </div>
  );
}
