# StellarVault

**Park USDC. Get shares. Check every number.**

StellarVault is a Soroban smart-contract vault on **Stellar Testnet**. You deposit Testnet USDC and receive vault shares that represent your proportional ownership, then redeem the shares to withdraw USDC. The contract does every part of the accounting on-chain (deposits, share issuance, redemptions, totals), and every action is on the public record.

> Testnet only. Everything uses Circle's free test USDC, which has no monetary value.

| | |
|---|---|
| **Vault contract** | [`CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4`](https://stellar.expert/explorer/testnet/contract/CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4) |
| **USDC (Stellar Asset Contract)** | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) · issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` |
| **Deploy transaction** | [`599e04ef…b361`](https://stellar.expert/explorer/testnet/tx/599e04ef9f8663c1bd0a6f62467b0fd4b0ecdd6a26b0687ddf7dc633ed0eb361) (ledger 5,971,573) |
| **Contract tests** | 46 / 46 passing · [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) |
| **On-chain evidence** | [docs/TESTNET_EVIDENCE.md](docs/TESTNET_EVIDENCE.md) |
| **Live demo** | **https://okeoyebade-del.github.io/StellarVault/** · walkthrough below |

---

## How it works

1. **Deposit USDC.** Your wallet signs the deposit, and the vault pulls exactly that amount.
2. **Get shares by formula.** `shares = floor(assets × totalShares ÷ totalAssets)`. The first deposit is 1 : 1.
3. **Withdraw any time.** Hand back shares (`assets = floor(shares × totalAssets ÷ totalShares)`), or ask for an exact USDC amount, in which case the shares are rounded **up**.

Every rounding favours the vault, so value can never leak to whoever is transacting. The full share-accounting spec, rounding policy, invariants and authorization model are in [docs/SMART_CONTRACT_ARCHITECTURE.md](docs/SMART_CONTRACT_ARCHITECTURE.md).

**Security properties**, each tested in the suite and demonstrated on Testnet:
- Only the share owner can redeem or withdraw (`owner.require_auth()`). [A refused attempt by another wallet](https://stellar.expert/explorer/testnet/tx/c1f67bd0a18de38a2c6c85155cc4ddca3d8daa2e34c9215486e7039cbc75a49c) is on the public record.
- You can't redeem more shares than you own. [Refused on-chain](https://stellar.expert/explorer/testnet/tx/b7dcabbbf94c810c6659c63fb59ccf7e301046a92da77fcaff51a54900791f2a).
- Transactions are atomic: a failed transfer or a rejected call changes no balances.
- Total assets are tracked internally, so USDC sent straight to the contract can't manipulate the share price.

## Repository layout

```
contracts/vault/   Soroban vault contract (Rust) + 46 tests
app/               Web app (React + TypeScript + Vite, Motion, Stellar Wallets Kit)
scripts/deploy.sh  Build, test and deploy to Testnet
docs/              Architecture, contract spec, deployment, evidence, design and motion specs
```

## Quick start

### Contract

```bash
# Rust + the wasm32v1-none target + stellar CLI
cargo test -p stellar-vault          # 46 tests
stellar contract build               # → target/wasm32v1-none/release/stellar_vault.wasm
./scripts/deploy.sh                  # optional: deploy your own copy to Testnet
```

### Web app

```bash
cd app
npm install
npm run dev                          # http://localhost:5173
npm run build                        # typecheck + production build
```

The app points at the deployed contract by default. To point it elsewhere, copy `app/.env.example` to `app/.env`.

**Using it:** install a Stellar wallet (Varial, formerly Freighter; xBull; Lobstr; …) set to **Testnet** → **Launch app** → **Connect wallet**. The deposit button walks you through anything missing: free test XLM, a one-time USDC trustline, then test USDC from [Circle's faucet](https://faucet.circle.com).

## The web app

- **Vault:** your position, vault totals, ownership, the formula with live numbers, your activity, and a deposit/withdraw ticket.
- **Deposit / Withdraw:** amounts are validated locally with the contract's own rounding, then simulated on the network before your wallet opens. You approve in your wallet, the app sends the transaction and waits for confirmation, then prints a receipt (built from the contract's event) with a link to the explorer.
- **Ledger:** every deposit and withdrawal by every holder, read from contract events, with a running reconciliation.
- **Security:** refused attempts on the public record, plus "try it yourself" checks.
- **Mobile:** sidebar on desktop; bottom tab bar and card layouts on phones.

The app never asks for or stores secret keys or recovery phrases. Your wallet does all the signing.

## Documentation

| Doc | What's in it |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, flows, authorization model, deployment pipeline |
| [SMART_CONTRACT_ARCHITECTURE.md](docs/SMART_CONTRACT_ARCHITECTURE.md) | Storage, interface, share math, rounding, invariants, test plan |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Contract ID, USDC address, deploy transactions, smoke test |
| [TEST_RESULTS.md](docs/TEST_RESULTS.md) | `cargo test` output |
| [TESTNET_EVIDENCE.md](docs/TESTNET_EVIDENCE.md) | Deposits, withdrawals and rejected operations, with explorer links (CLI and web app) |
| [DESIGN_RESEARCH.md](docs/DESIGN_RESEARCH.md) · [DESIGN_SPEC.md](docs/DESIGN_SPEC.md) · [MOTION_SPEC.md](docs/MOTION_SPEC.md) | UI research, design system and motion |

## Demo

**Live app:** https://okeoyebade-del.github.io/StellarVault/ (Stellar Testnet; connect a wallet set to Testnet)

### 🎬 Demo video

**[▶ Watch the demo video (MP4, 87 s)](docs/media/stellarvault-demo.mp4)** · [direct download](https://github.com/okeoyebade-del/StellarVault/raw/main/docs/media/stellarvault-demo.mp4)

Recorded in real time against Stellar Testnet: landing → launch app → connect wallet → deposit 0.25 USDC (tracker → printed receipt → balances update) → hand back 0.25 shares → ledger → over-redeem check refused → attempt on another holder's shares **refused on-chain**. Every transaction in it is listed under [Demo video run](docs/TESTNET_EVIDENCE.md#demo-video-run).

Quick look (GIF):

![StellarVault demo](docs/media/demo.gif)

| Landing | Vault |
|---|---|
| ![Landing](docs/media/landing.jpg) | ![Vault](docs/media/vault.jpg) |
| **Ledger** | **Security** |
| ![Ledger](docs/media/ledger.jpg) | ![Security](docs/media/security.jpg) |

> The recordings were made with the app's local `e2e` signer (a throwaway Testnet demo key), so no wallet pop-up appears in it. With a real wallet, your wallet asks you to approve at the "Approve in your wallet" step. The e2e signer only exists in `npm run dev:e2e` and is not in production builds.

## Scope

Testnet only. Out of scope: Mainnet, yield, lending, borrowing, staking, swaps, external DeFi integrations, and third-party audits.
