import type { Transition, Variants } from "motion/react";

/** Decorative pops: stickers, headline words, cards. A little bounce is fine. */
export const pop: Transition = { type: "spring", stiffness: 420, damping: 22 };
/** Money and proof: receipts, balances, the tracker. Never overshoots. */
export const exact: Transition = { type: "spring", stiffness: 300, damping: 34, bounce: 0 };
/** Receipt print / sheet curve. */
export const sheet: Transition = { duration: 0.48, ease: [0.32, 0.72, 0, 1] };

export const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
export const wordUp: Variants = {
  hidden: { opacity: 0, y: "48%", rotate: 5 },
  show: { opacity: 1, y: 0, rotate: 0, transition: pop },
};
export const reveal = {
  initial: { opacity: 0.35, y: 56, scale: 0.96 },
  whileInView: { opacity: 1, y: 0, scale: 1 },
  viewport: { once: true, amount: 0.3 },
  transition: pop,
};
/** The neo-brutal press for buttons. */
export const press = {
  whileHover: { x: -2, y: -2, rotate: -1.5 },
  whileTap: { x: 4, y: 4, scale: 0.98 },
  transition: pop,
};
