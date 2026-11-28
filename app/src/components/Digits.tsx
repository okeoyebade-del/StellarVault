import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { exact } from "../lib/motion";

/**
 * Rolling number. Only changed digit columns move: up when the value grows,
 * down when it shrinks. Never runs on first render, so loads don't look like yield.
 */
export function Digits({ text, delay = 0 }: { text: string; delay?: number }) {
  const prev = useRef<string | null>(null);
  const reduce = useReducedMotion();
  const up = prev.current === null ? true : Number(text.replace(/,/g, "")) >= Number(prev.current.replace(/,/g, ""));
  const first = prev.current === null;
  useEffect(() => {
    prev.current = text;
  }, [text]);

  return (
    <span aria-label={text} style={{ display: "inline-flex", overflow: "hidden", verticalAlign: "bottom" }}>
      {text.split("").map((ch, i) => (
        <span key={i} aria-hidden="true" style={{ display: "inline-block", position: "relative" }}>
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={ch + "-" + i}
              style={{ display: "inline-block" }}
              initial={first || reduce ? false : { y: up ? "100%" : "-100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { y: up ? "-100%" : "100%", opacity: 0 }}
              transition={reduce ? { duration: 0.12 } : { ...exact, delay }}
            >
              {ch}
            </m.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}
