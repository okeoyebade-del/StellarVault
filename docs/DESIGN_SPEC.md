# StellarVault: Design Spec

Direction **B "Clearing House", refined.** This was chosen unanimously by three independent reviews: a technical hackathon judge, a senior product designer (with measured contrast), and a first-time user walkthrough. The research behind it is in [DESIGN_RESEARCH.md](./DESIGN_RESEARCH.md).

**Principle:** the product's only claim is *exact accounting that anyone can verify*. Every design choice either makes that claim visible or gets out of its way.

## Tokens

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--paper` | `#F6F4EF` | page | |
| `--surface` | `#FFFFFF` | cards | |
| `--rule` | `#E3DED4` | hairlines (decorative only) | |
| `--rule-input` | `#857F74` | input borders | 3.97 on white (≥3 UI) |
| `--ink` | `#1A1C20` | text, **primary button fill** | 15.5 on paper |
| `--ink-hover` | `#33363C` | button hover | 12.1 |
| `--muted` | `#62666E` | secondary text | 5.24 on paper |
| `--verified` | `#0E5E57` | **only** explorer links, confirmed stamps, focus ring (2px offset) | 6.93 on paper |
| `--verified-tint` | `#E4F0EE` | stamp background | 6.53 |
| `--testnet` / `--testnet-tint` | `#8A5100` / `#FBEFD8` | TESTNET badge, warnings | 5.66 |
| `--error` / `--error-tint` | `#B42318` / `#FDECEA` | errors | 5.75 |
| `--disabled` / `--disabled-ink` | `#ECE9E2` / `#55595F` | disabled button (label stays readable: it names the blocker) | 5.81 |

There is no separate success green: "confirmed" is a verified-teal stamp. Ordinary links (faucet, docs) are ink with an underline, so teal keeps meaning one thing.

## Type

- **Source Serif 4 600:** display type only:
  - marketing headings on the landing page (H1 76/78, section H2 36–48);
  - app page titles (H1 32/40);
  - the hero number (56/60);
  - receipt amounts.

  Never for controls, tables, body text or app section headings. Those use Public Sans 600 22/30.
- **App shell:** every page uses the shared Header component (logo, centred pill nav, TESTNET badge, wallet button or chip) and the shared Footer component (ink, four columns, Testnet disclaimer).
- **Public Sans:** everything else. Body 16/24, small 14/20, micro-labels 12 uppercase with +0.06em tracking, amount input 32/500.
- **JetBrains Mono 13/20:** hashes and addresses only.
- All figures use `font-variant-numeric: lining-nums tabular-nums`.

## Layout

Desktop is two columns, with the action card sticky on the right. On mobile, the position comes first and the action card follows it.

1. **Header:** wordmark, `● TESTNET` badge (tooltip: "Practice network. Tokens are free and worthless."), wallet button.
2. **Hero = your position.** "You can withdraw **5.00 USDC**", with "5.00 shares · 50.0% of the vault · Wallet 2.00 USDC" underneath. When disconnected, it shows a one-line explainer and a Connect button, never the TVL.
3. **Vault strip:** total assets, total shares, and a **Reconciled ✓** check (the vault's USDC balance read from the token contract equals `total_assets`). One muted line: "1 share = 1.0000000 USDC. No yield, so this stays fixed. Rounding always favors the vault."
4. **Action card:** Deposit / Withdraw tabs. The withdraw tab has "Amount in: [USDC | Shares]". Max only. A plain-sentence preview, and a "How is this worked out?" disclosure with the exact 7-decimal formula, the floor/ceil step and the first-deposit branch. A single button whose label names the blocker.
5. **Tracker:** "Checking it will work (free, nothing sent)" → "Approve in your wallet" → "Sending (usually ~5 s)" → "Confirmed". The hash is shown as soon as it's submitted.
6. **Receipt** for each confirmed tx: your before→after, then the vault totals *after* (with ledger number), timestamp, a raw-units toggle, and "See the public record ↗".
7. **Vault ledger:** every deposit and withdrawal by any address, built from contract events. It needs no wallet, and every row expands into a receipt. The known harness-incident tx is labelled with a link to the disclosure.
8. **Security checks:** the two on-chain rejected txs with their decoded errors, and "try it yourself" in the app (over-redeems are caught and explained before the wallet opens).
9. **Technical details (for checking):** vault contract, USDC token contract, issuer, WASM hash, repo link.

## Copy rules

| Instead of | Say |
|---|---|
| Add trustline | **Turn on USDC in your wallet**: "One-time setup. Stellar wallets must switch on each coin before holding it. Moves no money." |
| Simulating | Checking it will work (free, nothing sent) |
| Burn shares | Shares handed back |
| Redeemable | You can withdraw |
| SAC | USDC token contract |
| Verify on explorer | See the public record ↗ |
| User rejected | Cancelled. Nothing was sent. (neutral, not an error) |
| raw base units | Always formatted USDC; raw values only behind the toggle |

Contract errors become sentences, for example `#4`: "You only have 2.00 shares." The user's input is kept for a retry, and a "Copy error details" button is offered.

## Don'ts

No APY or yield language, no share-price tile or chart, no 25/50/75 chips, no dark mode in the MVP (the tokens are CSS variables, so it's cheap later), no mock numbers that imply yield.
