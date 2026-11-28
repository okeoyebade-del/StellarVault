/**
 * Exact amount handling. USDC and vault shares both use 7 decimals.
 * Values are bigint base units end to end; strings only at the edges.
 */
export const DECIMALS = 7;
const SCALE = 10n ** BigInt(DECIMALS);

export type ParseResult =
  | { ok: true; value: bigint }
  | { ok: false; reason: "empty" | "format" | "decimals" };

export function parseAmount(input: string): ParseResult {
  const s = input.trim().replace(/,/g, "");
  if (!s) return { ok: false, reason: "empty" };
  if (!/^\d*\.?\d*$/.test(s) || s === ".") return { ok: false, reason: "format" };
  const [whole, frac = ""] = s.split(".");
  if (frac.length > DECIMALS) return { ok: false, reason: "decimals" };
  return { ok: true, value: BigInt(whole || "0") * SCALE + BigInt((frac + "0".repeat(DECIMALS)).slice(0, DECIMALS)) };
}

/** 12345678n -> "1.2345678"; keeps at least `min` decimals (default 2). */
export function formatAmount(v: bigint, min = 2): string {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const whole = (a / SCALE).toLocaleString("en-US");
  let frac = (a % SCALE).toString().padStart(DECIMALS, "0").replace(/0+$/, "");
  if (frac.length < min) frac = frac.padEnd(min, "0");
  return (neg ? "-" : "") + whole + (frac ? "." + frac : "");
}

/** Full 7-decimal form, used in formulas and raw views. */
export const formatExact = (v: bigint) => formatAmount(v, DECIMALS);

/** Value suitable for putting back into an input field. */
export const toInput = (v: bigint) => formatAmount(v, 0).replace(/,/g, "");

export function percent(part: bigint, whole: bigint): string {
  if (whole <= 0n) return "0%";
  const bp = (part * 10000n) / whole; // basis points, floor
  const s = (Number(bp) / 100).toFixed(1).replace(/\.0$/, "");
  return `${s}%`;
}

/** floor(x*y/d), matching the contract's rounding. */
export const mulDivFloor = (x: bigint, y: bigint, d: bigint) => (d === 0n ? 0n : (x * y) / d);
/** ceil(x*y/d). */
export const mulDivCeil = (x: bigint, y: bigint, d: bigint) => {
  if (d === 0n) return 0n;
  const p = x * y;
  return p % d === 0n ? p / d : p / d + 1n;
};

export const shortAddr = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);
export const shortHash = (h: string) => h.slice(0, 8);
