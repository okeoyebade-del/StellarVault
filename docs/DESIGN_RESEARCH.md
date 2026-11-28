# StellarVault: Design Research Brief

> Scope: how comparable DeFi vault and Stellar apps design connect, stats, deposit/withdraw, transaction status, history and testnet onboarding, and what StellarVault should take from them. These are patterns to learn from. Do not copy any product's branding, logos, names or exact look.
> Researched: 2026-11-28, from the live apps (DOM text plus desktop and mobile screenshots), their docs and source code.

---

## 0. TL;DR

StellarVault should be one page with a sticky header (logo · **Testnet** chip · wallet button) and two columns on desktop. The left column holds the **vault stats strip**, then **your position**, then **activity**. The right column holds a sticky **action card** with Deposit and Withdraw tabs. On mobile, the columns stack and a sticky bottom bar holds the two actions. The transaction status shows **inline in the action card** as a 4-step stepper. A toast and a new history row confirm the result. Every hash and contract ID is truncated, copyable and links to Stellar Expert.

---

## 1. Page layout and information hierarchy

### What the references do

| Product | Pattern observed | Why it works |
|---|---|---|
| Yearn vault page ([yearn.fi/vaults/1/0x696d…6987](https://yearn.fi/vaults/1/0x696d02Db93291651ED510704c9b286841d506987)) | Desktop: a row of stat tiles (`EST. APY`, `30 DAY APY`, `TVL`) on the left and a **`YOUR DEPOSITS` tile directly above the action panel** on the right. Detail tabs (`Vault Info`, `Strategies`, `Risk`) and a chart sit below the stats. | The user's own number sits next to the controls that change it. The vault-wide numbers read as context. |
| Yearn mobile (same URL, 360px) | The stat tiles collapse to a **3-up row** (`Est. APY`, `TVL`, `Deposited`). **`Deposit` and `Withdraw` become a sticky bottom bar.** | The primary actions stay reachable without scrolling past charts. |
| Morpho vault ([app.morpho.org/…/steakhouse-usdc](https://app.morpho.org/ethereum/vault/0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB/steakhouse-usdc)) | A header stat row (`Total Deposits`, `Liquidity`, `Exposure`, `Net APY`) with a right-hand panel that has `Deposit` and `Withdraw` tabs. Amounts appear in both token and USD (`57.6M USDC` / `$57.59M`). | This is the standard "stats left, action right" split. The dual units help on mainnet. |
| Blend ([mainnet.blend.capital](https://mainnet.blend.capital/)) | A narrow centred column (about 750px). When disconnected, an **inline banner** reads "No account connected. Please connect your wallet to use Blend." The pool card shows `Supplied`, `Borrowed` and `Backstop`. | It is dense but calm, and the banner explains the empty state without a modal. |
| Soroswap ([app.soroswap.finance](https://app.soroswap.finance/)) and Aquarius ([aqua.network/swap](https://aqua.network/swap)) | A single centred action card about 300px wide. The CTA reads `Connect Wallet` / `CONNECT WALLET` when no wallet is connected. | This is the minimum layout for a single-action app. It is too sparse for us because we also need stats, a position and history. |

### Recommendation for StellarVault

```
Desktop ≥1024px (max-width ~1120px, 12-col grid)
┌ Header: Logo · [● Testnet] ··················· [GABC…WXYZ ▾] ┐
├ Onboarding checklist (only when needed, dismissible when done) ┤
├──────────── 7 cols ─────────────┬────────── 5 cols ────────────┤
│ Vault stats strip (4 tiles):    │ ACTION CARD (sticky top:88px)│
│ Total assets · Total shares ·   │ [Deposit | Withdraw]         │
│ Share price · Asset/Network     │  amount input, preview rows, │
│ Your position card:             │  CTA, inline tx stepper      │
│ My shares · Redeemable USDC ·   │                              │
│ Wallet USDC                     │                              │
│ Activity (tx history table)     │                              │
├─────────────────────────────────┴──────────────────────────────┤
│ Vault details: contract IDs, asset issuer, network, explorer   │
└────────────────────────────────────────────────────────────────┘
Mobile <640px: header → checklist → position → action card → stats (2×2) → activity → details;
sticky bottom bar [Deposit] [Withdraw] that scrolls to / focuses the card.
```

- **Above the fold, when connected:** your position plus the action card. **When disconnected:** the stats strip, the action card with a `Connect wallet` CTA, and a one-line explainer ("Deposit test USDC, receive vault shares, redeem any time.").
- **Put your position first on mobile.** Users come back to check "how much is mine", not the TVL.
- There is no yield, so do not show an APY tile or a chart. That empty space is what makes the page look like a real product rather than a template. Replace it with a **Share price** tile (total assets ÷ total shares), which explains why the redeemable amount can differ from what was deposited.

---

## 2. Deposit / withdraw action panel

### Patterns observed

| Element | Yearn | Morpho | Others | Take-away |
|---|---|---|---|---|
| Mode switch | Tabs `Deposit` / `Withdraw` / `My Info`, plus a segmented `Locked` / `Unlocked` **inside** the panel | Tabs `Deposit` / `Withdraw` | Aquarius: segmented `Swap` / `Limit` above the card | Use **tabs** for Deposit/Withdraw. For "redeem shares vs withdraw USDC", use a **segmented control inside the Withdraw tab**, which is the same nesting Yearn uses. |
| Amount input | Large `0.00`, label `Amount`, token pill, USD sub-line | `Deposit USDC` label | Soroswap/Aquarius: big `0`, `$0.00` beneath | Use a large numeral input with the unit shown on the right of the field. |
| Balance and MAX | Chips `25%` `50%` `75%` `Max` | `0.00 USDC MAX` | Soroswap: `0 XLM` balance under the field | Show "Balance: 1,240.50 USDC" with **Max**, and optional 25/50/75% chips. In shares mode, use "Shares: 1,180.2231" with **Max**. |
| Preview rows | `You Will Deposit`, `You Will Receive`, `Vault share value`, `Est. Annual Return` | `Deposit (USDC)`, `APY`, `Projected monthly/yearly earnings` | | Show a short key/value list that updates live from `preview_*` simulation. |
| Disconnected CTA | `Connect Wallet` (full-width, primary) | `Connect` | Soroswap/Aquarius identical | The CTA button doubles as the connect entry point. |
| Explanatory note | A boxed bullet note under the preview (`14 day cooldown`, `5 day withdrawal window`) | | | Use a small info callout for "Testnet tokens have no value" or rounding notes. |

### StellarVault spec

**Deposit tab:** `Amount (USDC)` → `Balance: X USDC · Max`. Preview rows:
- `You deposit` 100.00 USDC
- `You receive` ≈ 99.9821 shares (from `preview_deposit`)
- `Share price` 1 share = 1.000179 USDC
- `Network fee` ≈ 0.00012 XLM (from simulation; label it as an estimate)

**Withdraw tab:** Segmented control `[Redeem shares | Withdraw USDC]`. When the mode changes, keep the input but convert or clear it explicitly, and never reinterpret the number silently.
- Redeem mode: `You burn` N shares → `You receive ≈` X USDC (`preview_redeem`)
- Withdraw mode: `You receive` X USDC → `Shares burned ≈` N (`preview_withdraw`)

**One CTA whose label states the blocker.** This is the pattern Yearn, Morpho and the Stellar swap apps share.

| State | Button label | Enabled |
|---|---|---|
| No wallet | `Connect wallet` | yes, opens the kit modal |
| Wrong network | `Switch wallet to Testnet` | no |
| No trustline | `Add USDC trustline` | yes, sends `changeTrust` |
| Empty or zero amount | `Enter an amount` | no |
| Over balance | `Insufficient USDC balance` / `Not enough shares` | no |
| > 7 decimals | `Max 7 decimal places` | no |
| Ready | `Deposit 100 USDC` / `Redeem 50 shares` | yes |
| In flight | `Simulating…` → `Confirm in wallet…` → `Submitting…` | no, which prevents double-submit |

**Input rules**
- Use `inputmode="decimal"`. Accept `,` as a decimal separator. Strip leading zeros. Do not reformat while the user types, and add thousands separators only on blur.
- Show a validation message under the field in danger colour, in plain words ("You have 40.00 USDC"). Keep the button in its labelled disabled state as well.
- Debounce simulation by about 300ms. While it runs, show a skeleton shimmer in the preview values, not a spinner over the whole card.

---

## 3. Transaction status UX

### Evidence

- **Stellar's own dapp guidance** ([skills.stellar.org/skills/dapp](https://skills.stellar.org/skills/dapp/SKILL.md)):
  - Show the predicted result from a free simulation before signing, and show the destination and amount before signing.
  - Show a loading state during signing. **Display the hash as soon as the transaction is submitted**, then track pending → success/failed.
  - Prevent double-submission.
  - `PENDING`/`DUPLICATE` mean the transaction is queued, so poll for the result. `TRY_AGAIN_LATER` means retry.
  - Map these cases to readable messages: user rejected, insufficient XLM, unfunded account, network mismatch, timeout/expiry.
- **Aave interface source** ([github.com/aave/interface](https://github.com/aave/interface)):
  - The success view reads "You {action} {amount} {symbol}" with a **Review Transaction** explorer link and `Add to wallet`.
  - The failure view reads `Transaction Failed` / "We were unable to complete this transaction" with **`Copy error text`** and `Get support`.
  - Wallet error code 4001 maps to **"You cancelled the transaction."**, a neutral tone rather than an alarming one.
- **Aave V4 SDK docs** ([aave.com/docs/aave-v4](https://aave.com/docs/aave-v4/getting-started/typescript)): status copy includes "Waiting for signature…", "Swap completed successfully!" and "View transaction".
- **Toast libraries** (Blockscout SDK [docs.blockscout.com/devs/blockscout-sdk](https://docs.blockscout.com/devs/blockscout-sdk), Avalanche BuilderKit [build.avax.network](https://build.avax.network/docs/builderkit/components/transaction/transaction-button)): pending, success and error toasts each carry a timestamp and an explorer link.

### Recommendation: inline stepper + toast + history row

1. **Inline stepper in the action card.** It replaces the preview rows while a transaction is running:
   `① Simulating` → `② Awaiting signature (check your wallet)` → `③ Pending on Testnet · hash a1b2…9f0e ↗` → `④ Confirmed`.
   - Mark each step with a dot: done ✓, active spinner, failed ✕.
   - Show the elapsed time on step 3.
2. **On success:** the card shows "Deposited 100.00 USDC · received 99.98 shares", then `View on Stellar Expert ↗` and `Done`. Show the *actual* amounts from the transaction result, not the preview. A toast confirms the same thing, and balances refresh after the chain read-back with no optimistic update, as ARCHITECTURE.md §8 already requires.
3. **On failure, keep the user's input** so they can retry in one click.

| Case | Copy (example) | Tone and action |
|---|---|---|
| User rejected signature | "You cancelled the signature. Nothing was sent." | Neutral grey, `Try again` |
| Simulation fails (e.g., amount > redeemable) | "This would fail: you can redeem at most 1,180.22 shares." | Shown **before** signing, so it is never a wallet prompt |
| Contract error code | Map each `VaultError` to a sentence, e.g. "Amount must be greater than zero." | `Copy error details` reveals the raw code and XDR |
| Insufficient XLM | "You need a little testnet XLM for fees." | Link to Friendbot / Stellar Lab `Fund account` |
| Timeout / expired | "The network didn't confirm in time. Check the explorer before retrying." | Hash link + `Retry` |

**Hash display:** use monospace and a `4…4` truncation (`a1b2…9f0e`). Clicking the hash copies it with a "Copied" tooltip, and a separate ↗ icon opens `https://stellar.expert/explorer/testnet/tx/<hash>`.

**History list (left column):** use a compact table, which becomes stacked rows on mobile. Columns:
- Type icon + label (`Deposit` / `Redeem` / `Withdraw`)
- Amount in → amount out, e.g. "100.00 USDC → 99.98 sh"
- Relative time with the absolute time on hover
- Status pill
- Hash ↗

Show an empty state of "No activity yet. Your deposits and withdrawals will appear here."

---

## 4. Wallet connect, address display, network mismatch

- **Stellar Wallets Kit** ([stellarwalletskit.dev](https://stellarwalletskit.dev/), [GitHub](https://github.com/Creit-Tech/Stellar-Wallets-Kit), [JSR API](https://jsr.io/@creit-tech/stellar-wallets-kit/doc)):
  - `authModal()` returns `{address}`. The `authModal` init options include `showInstallLabel` and `hideUnsupportedWallets`, so wallets that are not installed can be labelled rather than hidden.
  - Theme tokens (`background`, `foreground`, `primary`, `danger`, `border`, `border-radius`, `font-family`, …) with `SwkAppLightTheme`/`SwkAppDarkTheme` defaults let you **style the modal with our own tokens** so it doesn't look bolted on.
  - Subscribe to `STATE_UPDATED`, which carries `{address, networkPassphrase}`, and to `DISCONNECT`. `getNetwork()` exists for wallets where the app can't choose the network.
  - Use `ButtonMode.free` if we want our own button.
- **Freighter is now branded "Varial".** `@stellar/varial-sdk` replaces `@stellar/freighter-api` ([developers.stellar.org](https://developers.stellar.org/docs/build/guides/freighter/prompt-to-sign-tx); kit docs list "Freighter (now Varial)"). The onboarding copy should name both ("Freighter / Varial") during the transition.
- **Header pattern:** Stellar Lab ([lab.stellar.org](https://lab.stellar.org/)) puts a `● Testnet` network pill **immediately left of** `Connect wallet`. DeFindex ([app.defindex.io](https://app.defindex.io/)) does the same with a `Mainnet ▾` selector.
- **Address display:**
  - Use `GABC…WXYZ` (4+4), which is the convention Blend uses for `Pool CBAK...QWAO`. Show it in monospace with a small identicon.
  - The dropdown offers: `Copy address`, `View on Stellar Expert ↗`, `Disconnect`. Show the full address in the dropdown so it can be checked character by character.
- **Network mismatch:** if `networkPassphrase` ≠ the Testnet passphrase, show a **non-dismissible amber banner** under the header ("Your wallet is on Mainnet. Switch it to Testnet to use StellarVault.") and set the CTA to the disabled `Switch wallet to Testnet` state. Keep read-only stats visible, and never block the whole page.
- **Disconnected state:** follow Blend's inline banner, not a blocking modal. Avoid ToS walls before the first click, which is what both Blend and Morpho show today.

---

## 5. Trust and clarity signals for a testnet product

| Signal | Reference | Do this |
|---|---|---|
| Persistent network chip | Stellar Lab `● Testnet`, DeFindex `Mainnet ▾` | An amber `● TESTNET` chip in the header on every screen. Also put "· Testnet" in the browser tab title. |
| "No real funds" statement | Stellar Lab network card: "Safely test transactions without real funds." | One line in the footer and in the onboarding card: "Testnet only: tokens have no monetary value." |
| Contract IDs + explorer | Yearn `Addresses` section (vault, token contract, "View vault on block explorer"); Morpho `0xBEEF...64CB` → etherscan; Blend `Pool`/`Oracle`/`Admin` IDs | A "Vault details" card listing the **vault contract**, the **USDC asset contract (SAC)**, the issuer `GBBD…LFLA5`, the network and the RPC. Each entry is truncated, copyable and links to `stellar.expert/explorer/testnet/contract/<id>`. |
| Weak example | Blend testnet ([testnet.blend.capital](https://testnet.blend.capital/)) signals testnet only through the pool name ("Testnet v2.1 Pool") | Do not rely on the name alone. A chip and a banner are both cheap. |
| Read-back honesty | ARCHITECTURE.md §8 | Show a "Last updated 12s ago · ⟳" next to the stats. |

**First-time onboarding checklist** (shown when connected and a step is incomplete, collapsed to a ✓ line when all are done):
1. `Fund account with test XLM`: Friendbot or Stellar Lab `Fund account`.
2. `Add USDC trustline`: a one-click `changeTrust`, with copy saying why: "Stellar accounts must opt in to hold an asset."
3. `Get test USDC`: link to [faucet.circle.com](https://faucet.circle.com) with the instruction "choose Stellar Testnet, paste your address". Copy the address with one click from the card. Secondary sources report a limit of about 1 request per 24h per network, so say so in the card. Trustline background: [Circle trustline quickstart](https://developers.circle.com/stablecoins/quickstart-setup-usdc-trustline-stellar).
4. `Make your first deposit`: focuses the action card.

---

## 6. Visual language

### Trends observed

| Product | Mode | Palette notes | Type and number style |
|---|---|---|---|
| Yearn | Light (dark toggle) | Near-white, black text, saturated blue CTA | Geometric sans. Uppercase micro-labels (`EST. APY`) over large figures |
| Euler ([app.euler.finance/earn](https://app.euler.finance/earn)) | Dark | Near-black navy, teal CTA, amber `Warning` / `Restricted` chips | Dense list cards, green APY figures |
| Blend | Dark | Charcoal, green primary, red `Reject` | Clean sans, compact `$301.32k` notation |
| Stellar Lab | Light | White, black CTA, single coloured network dot | Inter-style sans. The Stellar Design System uses **Inter + Inconsolata** ([design-system.stellar.org](https://design-system.stellar.org/)) |
| Soroswap / Aquarius | Light | Strong single brand hue on a soft background | Large rounded numerals in the swap card |

Common threads:
- One accent colour, used only for primary actions.
- Semantic amber for warnings and red for errors.
- Small uppercase labels over large tabular figures.
- Monospace or a separate treatment for addresses.
- Light/dark toggles are increasingly standard.

### Three original directions

**A. "Night Ledger": dark, precise, terminal-adjacent**
- Mood: a calm operator's console. The numbers are the hero, there is no glow or gradient, and it feels serious and trustworthy.
- Palette: bg `#0D1014` · surface `#151A20` · raised `#1C232B` · border `#2A323C` · text `#E8ECF1` · muted `#8B95A3` · accent (actions) `#6FA8FF` · positive `#3ECF8E` · warning/testnet `#F2B544` on `#2A2213` · danger `#FF6B6B`.
- Type: **IBM Plex Sans** (UI, 15px base) + **IBM Plex Mono** (addresses, hashes, and optionally all figures).
- Details: 1px borders, not shadows. Radius 10px. Figures are 28–32px semibold with tabular numerals.

**B. "Clearing House": light, editorial, bank-statement calm**
- Mood: a well-typeset statement. It is warm and reassuring and the friendliest option for non-crypto judges.
- Palette: bg `#F6F4EF` · surface `#FFFFFF` · border `#E3DED4` · ink `#1A1C20` · muted `#62666E` · accent `#0E5E57` (deep teal) · positive `#2E7D4F` · warning/testnet `#9A5B00` on `#FBEFD8` · danger `#B42318`.
- Type: **Source Serif 4** for headings and the big balance figure, **Public Sans** for UI, **JetBrains Mono** for hashes and IDs.
- Details: hairline rules between preview rows, like a receipt, with a double rule above "You receive". Radius 6px. Shadows almost absent.

**C. "Orbit": indigo band + bright signal, demo-friendly**
- Mood: an energetic hackathon demo that is still legible. It references space without using any Stellar brand assets.
- Palette: hero band `#141B3D` (stats sit on it in white `#F5F7FF`) · page bg `#F3F5FB` · surface `#FFFFFF` · border `#DDE2EF` · text `#121733` · muted `#5B6383` · accent `#FF7A45` (tangerine CTA) · positive `#12B886` · warning/testnet `#F59F00` on `#FFF4DB` · danger `#E03131`.
- Type: **Manrope** (UI and figures, 600–700 for numbers) + **DM Mono** (hashes).
- Details: the action card overlaps the bottom of the indigo band on desktop. Radius 14px, soft shadow `0 8px 24px rgba(20,27,61,.08)`.

**Rules for all three directions**
- Apply `font-variant-numeric: tabular-nums` to every number.
- Display USDC with 2 decimals and shares with up to 4. Show full 7-decimal precision in a tooltip and in the input. Never round a "Max" value.
- Spacing scale is 4/8/12/16/24/32. The body text never goes below 14px.
- Check contrast at AA. Test the amber testnet chip text specifically.
- The accent appears only on primary CTAs and focus rings. Green means success only, red means error only, and amber means warning/testnet only.

---

## 7. Common mistakes to avoid

1. **A CTA that is silently disabled.** Always say why in the label ("Insufficient USDC balance").
2. **Showing the hash only after confirmation.** Show it from submission, because pending transactions need a link too.
3. **Optimistic balances** that jump back when a transaction fails. Read back from the chain after `SUCCESS`.
4. **Treating a user rejection as an error.** Use neutral copy and no red alarm (Aave maps 4001 to "You cancelled the transaction.").
5. **Raw contract errors** (`Error(Contract, #3)`) shown to users. Map them, and put the raw text behind "Copy error details".
6. **Network shown only in the wallet.** Keep a testnet chip always visible and block submits when the network mismatches.
7. **Reformatting the input while typing** (cursor jumps, `1,0` becomes `10`). Format only on blur.
8. **Shares/USDC toggle ambiguity:** the same number silently changing meaning. Relabel the field and the preview, and convert or clear the value.
9. **Over-precision or under-precision:** `99.98213456 USDC` in the stats is too much, and rounding "Max" causes dust or failures.
10. **ToS or "connect first" walls** that hide the product. Let visitors read the stats before connecting.
11. **Yield-app props without yield:** APY tiles, charts and "earn" language. They mislead and invite questions.
12. **Unstyled third-party modal:** theme the Wallets Kit with our tokens.
13. **Mobile action buried below the history list.** Use a sticky bottom action bar, as Yearn does on mobile.

---

## 8. Sources and render notes

| Source | URL | Notes |
|---|---|---|
| Yearn vault (desktop + mobile) | https://yearn.fi/vaults/1/0x696d02Db93291651ED510704c9b286841d506987 | Rendered fully. The richest panel reference. |
| Morpho vault | https://app.morpho.org/ethereum/vault/0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB/steakhouse-usdc | Behind a ToS modal. Labels taken from the DOM. |
| Blend (mainnet / testnet) | https://mainnet.blend.capital/ · https://testnet.blend.capital/ | Behind a ToS modal. DOM text was readable. |
| Euler Earn | https://app.euler.finance/earn | Rendered. |
| Soroswap | https://app.soroswap.finance/ | Rendered. |
| Aquarius | https://aqua.network/swap | Rendered. |
| DeFindex app / docs | https://app.defindex.io/ · https://docs.defindex.io/ | The app root is a vault-creation form with no deposit UI visible. |
| Stellar Lab | https://lab.stellar.org/ | Rendered. Network pill pattern. |
| Stellar Wallets Kit | https://stellarwalletskit.dev/ · https://jsr.io/@creit-tech/stellar-wallets-kit/doc | API and theme tokens. Modal internals are not documented. |
| Stellar dapp skill | https://skills.stellar.org/skills/dapp/SKILL.md | Tx states and error checklist. |
| Stellar Design System | https://design-system.stellar.org/ | Inter + Inconsolata. |
| Aave interface source | https://github.com/aave/interface | Success and error copy, 4001 mapping. |
| Circle USDC on Stellar | https://developers.circle.com/stablecoins/quickstart-setup-usdc-trustline-stellar · https://faucet.circle.com | Trustline + faucet. |
| Freighter → Varial | https://developers.stellar.org/docs/build/guides/freighter/prompt-to-sign-tx | The old docs.freighter.app guide now 404s. |
| Did not render or not useful | Kamino (`app.kamino.finance/lending` redirects to a 404), Beefy (vault slug 404), web3designprinciples.com (404), Tanooki Medium post (403) | Skipped. |
