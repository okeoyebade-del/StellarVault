import { m } from "motion/react";
import { useState, type ReactNode } from "react";
import { press } from "../lib/motion";
import type { Explained } from "../lib/errors";

type BtnProps = {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "sun" | "ink" | "white";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  disabled?: boolean;
  external?: boolean;
  ariaLabel?: string;
};

/** Neo-brutal button: lifts on hover, presses flat on tap. */
export function Btn({ children, onClick, href, variant = "sun", size = "md", block, disabled, external, ariaLabel }: BtnProps) {
  const cls = ["btn", variant === "sun" ? "" : variant, size === "md" ? "" : size, block ? "block" : ""].join(" ").trim();
  const motionProps = disabled ? {} : press;
  if (href) {
    return (
      <m.a className={cls} href={href} aria-label={ariaLabel} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} {...motionProps}>
        {children}
      </m.a>
    );
  }
  return (
    <m.button type="button" className={cls} onClick={disabled ? undefined : onClick} aria-disabled={disabled || undefined} aria-label={ariaLabel} {...motionProps}>
      {children}
    </m.button>
  );
}

export function Sk({ w = "4ch" }: { w?: string }) {
  return (
    <span className="sk" style={{ width: w }} aria-hidden="true">
      0
    </span>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="chip"
      style={{ cursor: "pointer", background: done ? "var(--mint)" : undefined, font: "700 12px var(--mono)" }}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked; text stays selectable */
        }
      }}
    >
      <span aria-live="polite">{done ? "✓ Copied" : label}</span>
    </button>
  );
}

/** An explained error with "Copy error details". */
export function ErrorNote({ error, onRetry }: { error: Explained; onRetry?: () => void }) {
  return (
    <div className={error.cancelled ? "notice dashed" : "notice bad"} role={error.cancelled ? "status" : "alert"}>
      <p style={{ fontWeight: 700 }}>{error.title}</p>
      {error.detail && <p style={{ marginTop: 4, fontWeight: 500 }}>{error.detail}</p>}
      {!error.cancelled && (
        <div className="row-gap" style={{ marginTop: 10 }}>
          {onRetry && (
            <Btn size="sm" variant="white" onClick={onRetry}>
              Try again
            </Btn>
          )}
          <CopyButton text={error.raw} label="Copy error details" />
        </div>
      )}
    </div>
  );
}
