import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { txUrl } from "../config";
import { exact, sheet } from "../lib/motion";
import type { TxState } from "../state/useTx";
import { Btn, ErrorNote } from "./Ui";

const STEPS = [
  { title: "Checking it will work", sub: "Free, nothing is sent yet" },
  { title: "Approve in your wallet", sub: "Look for your wallet's window" },
  { title: "Sending", sub: "Usually about 5 seconds" },
  { title: "Confirmed", sub: "Your receipt is below" },
];

const ORDER = ["checking", "signing", "sending", "confirmed"] as const;

/** The 4-step tracker shown inside the ticket while a transaction runs. */
export function Tracker({ label, state }: { label: string; state: TxState }) {
  const idx = ORDER.indexOf(state.phase as (typeof ORDER)[number]);
  const failed = state.phase === "failed";
  return (
    <div aria-live="polite">
      <p className="cap" style={{ marginBottom: 18 }}>{label}</p>
      {STEPS.map((s, i) => {
        const done = idx > i || (state.phase === "confirmed" && i === 3);
        const now = idx === i && state.phase !== "confirmed";
        const isFailHere = failed && i === Math.max(0, stepOfFailure(state));
        let sub = s.sub;
        if (now && i === 2 && state.waited >= 10) sub = `Still sending… ledgers close about every 5 s. Waited ${state.waited} s.`;
        return (
          <div className="step" key={s.title}>
            {i < 3 && (
              <span className="rail">
                <m.i initial={false} animate={{ scaleY: idx > i ? 1 : 0 }} transition={exact} />
              </span>
            )}
            <m.span
              className={`node ${isFailHere ? "no" : done ? (i === 3 ? "ok" : "done") : now ? "now" : ""}`}
              animate={now ? { y: [0, -3, 0] } : { y: 0 }}
              transition={now ? { duration: 1.2, repeat: Infinity } : exact}
            >
              {isFailHere ? "✕" : done ? "✓" : i + 1}
            </m.span>
            <div style={{ paddingTop: 4 }}>
              <p style={{ fontWeight: now || done || isFailHere ? 700 : 500, color: now || done || isFailHere ? "var(--ink)" : "var(--muted)" }}>
                {isFailHere ? "Refused" : s.title}
              </p>
              {(now || (i === 3 && done)) && <p className="muted" style={{ fontSize: 14, marginTop: 2 }}>{sub}</p>}
            </div>
          </div>
        );
      })}
      {state.hash && (
        <p className="mono" style={{ marginTop: 16, padding: "8px 10px", border: "2.5px solid var(--ink)", borderRadius: 10, background: "var(--ground)" }}>
          <a className="rec" href={txUrl(state.hash)} target="_blank" rel="noreferrer">See the public record ↗</a>
        </p>
      )}
    </div>
  );
}

function stepOfFailure(state: TxState) {
  return state.hash ? 2 : 0;
}

/** Wraps the tracker, plus the outcome: cancelled (neutral) or failed (explained). */
export function TxOutcome({ state, onReset }: { state: TxState; onReset: () => void }) {
  if (state.phase === "cancelled" && state.error) return <ErrorNote error={state.error} />;
  if (state.phase === "failed" && state.error)
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ErrorNote error={state.error} />
        <Btn variant="white" onClick={onReset} block>
          Back to the form
        </Btn>
      </div>
    );
  return null;
}

/** The printed receipt with the stamp. Proof first; the caller rolls balances after. */
export function Receipt({ title, stamp = "CONFIRMED", tone = "ok", hash, children, action }: { title: string; stamp?: string; tone?: "ok" | "no"; hash?: string; children: ReactNode; action?: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <m.article
      className="receipt"
      aria-label={`Receipt: ${title}`}
      initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 -12px 100% -12px)", y: -20 }}
      animate={reduce ? { opacity: 1 } : { clipPath: "inset(0 -12px -12px -12px)", y: 0 }}
      transition={reduce ? { duration: 0.12 } : sheet}
    >
      <div className="perf" aria-hidden="true" />
      <m.span
        className={`stamp ${tone}`}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.15, rotate: tone === "ok" ? -4 : 5 }}
        animate={{ opacity: 1, scale: 1, rotate: tone === "ok" ? -4 : 5 }}
        transition={reduce ? { duration: 0.12 } : { ...exact, delay: 0.48 }}
      >
        {stamp}
      </m.span>
      <div style={{ padding: "16px 22px 20px", display: "flex", flexDirection: "column", gap: 4 }}>
        <p className="cap">Receipt</p>
        <p className="disp" style={{ fontSize: 30, lineHeight: "36px", margin: "6px 0 10px", paddingRight: 120 }}>{title}</p>
        {children}
        <div className="dash" style={{ margin: "12px 0" }} />
        <div className="row-gap" style={{ justifyContent: "space-between" }}>
          {hash ? (
            <a className="rec" href={txUrl(hash)} target="_blank" rel="noreferrer">See the public record ↗</a>
          ) : (
            <span />
          )}
          {action}
        </div>
      </div>
    </m.article>
  );
}

export function Line({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="line">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}
