import type { CSSProperties } from "react";

/**
 * Shrinks display type for long numbers (7-decimal amounts) so they never
 * overflow their box. Sets a CSS variable that the stylesheet reads, so
 * mobile rules can still scale it further.
 */
export function fit(text: string, base: number, fitsChars: number): CSSProperties {
  const n = Math.max(1, text.length);
  const size = Math.round(Math.max(base * 0.45, Math.min(base, (base * fitsChars) / n)));
  return { ["--fs" as string]: `${size}px` } as CSSProperties;
}
