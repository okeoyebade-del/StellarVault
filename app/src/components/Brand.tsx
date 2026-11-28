import type { CSSProperties } from "react";
import { m } from "motion/react";
import { pop } from "../lib/motion";

/** The vault-dial mark. `simple` drops the ticks for small sizes. `onDark` turns the shadow white. */
export function Mark({ size = 44, onDark = false, simple = size < 36, spinTicks = false }: { size?: number; onDark?: boolean; simple?: boolean; spinTicks?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="35" cy="35" r="26" fill={onDark ? "#FFFFFF" : "#121212"} />
      <circle cx="31" cy="31" r="26" fill="#FFD43B" stroke="#121212" strokeWidth={simple ? 5.5 : 4} />
      {!simple && (
        <m.g style={{ originX: "31px", originY: "31px", transformBox: "view-box" }} animate={{ rotate: spinTicks ? 45 : 0 }} transition={pop}>
          <path
            d="M49.5 31h3.5M31 49.5V53M12.5 31H9M31 12.5V9M44.1 44.1l2.5 2.5M17.9 44.1l-2.5 2.5M17.9 17.9l-2.5-2.5M44.1 17.9l2.5-2.5"
            stroke="#121212"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </m.g>
      )}
      <path
        d={simple ? "M31 15C32.5 25.5 36.5 29.5 47 31C36.5 32.5 32.5 36.5 31 47C29.5 36.5 25.5 32.5 15 31C25.5 29.5 29.5 25.5 31 15Z" : "M31 18C32.3 26.4 35.6 29.7 44 31C35.6 32.3 32.3 35.6 31 44C29.7 35.6 26.4 32.3 18 31C26.4 29.7 29.7 26.4 31 18Z"}
        fill="#121212"
      />
    </svg>
  );
}

export function Wordmark({ size = 22, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <span className="disp" style={{ fontSize: size, letterSpacing: "-0.035em", color: onDark ? "#fff" : undefined }}>
      Stellar
      <span
        style={
          onDark
            ? { background: "var(--sun)", color: "var(--ink)", padding: "0 4px", borderRadius: 4 }
            : { background: "linear-gradient(transparent 56%, var(--sun) 56%, var(--sun) 92%, transparent 92%)", padding: "0 2px" }
        }
      >
        Vault
      </span>
    </span>
  );
}

export function Star({ size = 120, fill = "#FFFFFF", className, style }: { size?: number; fill?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 0l2.2 7.2L21.5 5l-4.4 6.2L24 15l-7.5.9L17 24l-5-5.6L7 24l.5-8.1L0 15l6.9-3.8L2.5 5l7.3 2.2z" fill={fill} stroke="#121212" strokeWidth=".6" strokeLinejoin="round" />
    </svg>
  );
}

export function Squiggle({ color = "#FFD43B", style }: { color?: string; style?: CSSProperties }) {
  return (
    <svg width="160" height="40" viewBox="0 0 160 40" aria-hidden="true" style={style}>
      <path d="M4 20c12-16 24 16 36 0s24 16 36 0 24 16 36 0 24 16 36 0" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
