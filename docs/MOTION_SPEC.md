# StellarVault: Motion Spec

**Principle:** proof first, then the number moves. Motion confirms what the ledger already says. It never decorates and never gets ahead of the chain.

## Rules

- Animate only `transform`, `opacity` and `clip-path`.
- Every animation can be interrupted.
- Keyboard-triggered changes are instant.
- With `prefers-reduced-motion`, every move becomes a crossfade of 120 ms or less and all loops stop.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--d-instant` | 100 ms | press, copy, tooltip |
| `--d-fast` | 180 ms | labels, tabs, stamp |
| `--d-base` | 280 ms | disclosure, rows, tracker rail |
| `--d-slow` | 480 ms | receipt print, sheet, digit roll |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | default for anything entering or changing |
| `--ease-in` | `cubic-bezier(0.3, 0, 1, 1)` | exits only |
| `--ease-sheet` | `cubic-bezier(0.32, 0.72, 0, 1)` | bottom sheet and receipt |

## Signature motions

1. **The receipt prints.** It comes out from under the action card, revealed top-down by `clip-path` (480 ms, sheet curve).
2. **The stamp lands.** At +480 ms it scales 1.12 → 1 at a fixed −3° (CONFIRMED) or +4° (REJECTED), over 180 ms, with no bounce. Confirmed and rejected outcomes always arrive the same way.
3. **The digit roll waits for the stamp.** At +700 ms, only the changed digit columns roll (480 ms): up for a deposit, down for a withdrawal. Tabular figures mean nothing reflows.

## Moments

| Moment | Timing | Behaviour |
|---|---|---|
| Page load | 280 ms, out | Rise 8 px and fade, staggered: header 0, hero 60, vault strip 120, action card 180, ledger 240. Skeletons appear only after 150 ms, stay at least 300 ms, and pulse slowly (no shimmer). |
| Button blocker clears | 100 / 180 ms | The old label leaves rising 4 px; the new one rises in; the fill goes from disabled to ink. Typing digits swaps instantly. Press scales to 0.97. |
| Tabs · USDC \| Shares | 180 ms, out | The indicator slides; the panel crossfades with a 6 px shift in the direction of travel. |
| "How is this worked out?" | 280 ms, out | The height opens and the content fades in 60 ms later; the chevron turns over 180 ms. |
| Tracker | 280 ms / 1600 ms loop | The rail fills; the active node's ring pulses; done steps draw a check (180 ms); the hash appears as soon as it's submitted. After 10 s: "Still sending…", plus a public-record link. |
| Contract error | 180 ms, out | The inline message opens downward. The input is kept and nothing shakes. |
| Wallet cancel | 280 ms, in | The tracker folds back to the form. Neutral copy: "Cancelled. Nothing was sent." |
| New ledger row | 280 + 1200 ms | Slides in at the top with a `#EFEBE3` tint that fades out. If the reader has scrolled away, a "↑ 1 new entry" pill appears instead. |
| Reconciled ✓ | 280 ms | The check draws on first load and after a transaction only. Background refreshes do nothing. |
| Copy / tooltip | 100 ms | The icon becomes a check (0.8 → 1) and "Copied" shows for 1.5 s, announced politely. The TESTNET tooltip waits 400 ms on the first hover and is instant after that. |
| Mobile bar / sheet | 280 / 480 ms | The sticky bar slides up once the action card leaves the screen. The sheet uses the sheet curve, can be flicked down to close, and resists being dragged up. |

## Never

- **Count-up tickers on load.** Money that seems to grow implies yield.
- **Confetti or springy overshoot.** It makes money feel like a game, and an overshoot briefly shows a wrong value.
- **Optimistic balances.** A new number appears only after on-chain confirmation.

## Sources

Emil Kowalski ([great animations](https://emilkowal.ski/ui/great-animations), [practical tips](https://emilkowal.ski/ui/7-practical-animation-tips), [clip-path](https://emilkowal.ski/ui/the-magic-of-clip-path), [Vaul drawer](https://emilkowal.ski/ui/building-a-drawer-component)) · [Rauno Freiberg](https://rauno.me/craft/interaction-design) · [Vercel design guidelines](https://vercel.com/design/guidelines) · [Material 3 motion tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-motion.scss) · [Apple HIG motion](https://developer.apple.com/design/human-interface-guidelines/motion) · [NN/g on skeletons and waits](https://www.nngroup.com/articles/skeleton-screens/) · [NumberFlow](https://number-flow.barvian.me/) · [Family values](https://benji.org/family-values)

---

## v3 (neo-brutal app): Framer Motion implementation

The v3 canvas recreates these motions in CSS, because the canvas can't load libraries. In the React app, build them with [Motion](https://motion.dev) (`motion/react`, the package formerly called Framer Motion). There are two spring families:

```ts
// Decorative pops: stickers, headline words, cards. A little bounce is fine here.
export const pop = { type: "spring", stiffness: 420, damping: 22 };
// Money and proof: receipts, balances, the tracker. No overshoot, ever.
export const exact = { type: "spring", stiffness: 300, damping: 34, bounce: 0 };
```

| Element | Motion props |
|---|---|
| Hero headline words | parent `variants={{ show: { transition: { staggerChildren: 0.07 } } }}`; each word `initial={{ opacity: 0, y: "48%", rotate: 5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={pop}` |
| Highlighted words (USDC, shares) | same, but end at `rotate: ±2` with `scale` from 0.8 |
| Stickers | `initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: r, opacity: 1 }}`, then a `y: [0, -6, 0]` loop (4 s, `repeat: Infinity`) |
| App preview frame | enters `y: 40 → 0` with `pop`; `whileHover={{ rotateX: 4, rotateY: -7, y: -4 }}` inside a `perspective: 1200` wrapper |
| Buttons (neo-brutal press) | `whileHover={{ x: -2, y: -2, rotate: -1.5 }}`; `whileTap={{ x: 4, y: 4, scale: 0.98 }}`; animate `boxShadow` between `5px 5px 0` and `1px 1px 0` |
| Cards and sections | `initial={{ opacity: 0.35, y: 56, scale: 0.96 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.3 }} transition={pop}` |
| REJECTED / CONFIRMED stamps | `whileInView` from `scale: 1.6, rotate: -14` to `scale: 1, rotate: r` using `exact` |
| Parallax shapes | `const { scrollYProgress } = useScroll(); const y = useTransform(scrollYProgress, [0, 1], [0, -320]);` |
| Ticker band | `animate={{ x: ["0%", "-50%"] }} transition={{ duration: 28, ease: "linear", repeat: Infinity }}`; pause on hover |
| Logo dial | `whileHover` on the logo link rotates the tick group 45° (`pop`), like a lock clicking a notch |
| Tabs and the USDC / Shares switch | an indicator with a shared `layoutId="tab-pill"` and `transition={exact}` |
| Receipt printing | `AnimatePresence`; `initial={{ clipPath: "inset(0 0 100% 0)", y: -20 }} animate={{ clipPath: "inset(0 0 0% 0)", y: 0 }}` (480 ms, ease `[0.32, 0.72, 0, 1]`) |
| Balance digits | one `motion.span` per digit inside `AnimatePresence mode="popLayout"`, keyed by digit and value: `y: "100%" → 0` with `exact`, starting 700 ms after the stamp |

Use `useReducedMotion()` everywhere: when it returns true, replace every transform with a 120 ms opacity fade and stop all loops.
