# StellarVault: System Architecture

> Status: **Plan** (pre-implementation). This document describes the target architecture for the MVP. The contract design is covered in [SMART_CONTRACT_ARCHITECTURE.md](./SMART_CONTRACT_ARCHITECTURE.md).

## 1. What we are building

StellarVault is a single-asset vault on **Stellar Testnet**. Users deposit Testnet USDC into a Soroban contract and receive **vault shares**, which record their proportional ownership of the vault. Later they redeem those shares to get the underlying USDC back.

All deposits, share issuance, redemptions and accounting happen **on-chain**. The web app only builds transactions, asks the user's wallet to sign them, submits them, and displays on-chain state.

### In scope (MVP)

- One Soroban vault contract bound to one asset (Testnet USDC)
- Deposit → mint shares, redeem/withdraw → burn shares and pay out USDC
- On-chain accounting: total assets, total shares, per-user shares
- Deposit and withdraw events
- Web app with wallet connect, deposit, withdraw, balances, transaction status and explorer links
- Automated contract tests and a reproducible Testnet demo

### Out of scope

Yield, lending, borrowing, staking, swaps, strategies, external DeFi integrations, Mainnet, real-value assets, third-party audits.

---

## 2. System context

```mermaid
flowchart LR
    U[User] -->|uses| APP[StellarVault Web App<br/>static SPA]
    APP <-->|connect / sign tx| W[Stellar Wallet<br/>Freighter, xBull, Albedo, Lobstr…]
    APP -->|simulate / send / poll| RPC[Stellar RPC<br/>soroban-testnet.stellar.org]
    RPC --> NET[(Stellar Testnet)]
    NET --- V[Vault Contract]
    NET --- T[USDC Stellar Asset Contract]
    V -->|transfer| T
    APP -->|links| EXP[Stellar Expert<br/>Testnet Explorer]
```

| Component | Responsibility | Trust |
|---|---|---|
| **Vault contract** (Rust/Soroban) | Holds USDC, mints and burns shares, enforces auth and invariants, emits events | Source of truth |
| **USDC SAC** (Stellar Asset Contract for Circle's Testnet USDC) | Token transfers and balances | External, standard SEP-41 interface |
| **Web app** (React + TypeScript, static) | Builds, simulates and submits transactions; reads state; shows status | Untrusted UI: cannot move funds without a wallet signature |
| **Wallet** | Holds keys and signs transactions and auth entries | Only component that touches private keys |
| **Stellar RPC** | Simulation, submission, ledger reads, events | Public infrastructure |
| **Explorer** | Independent verification of transactions | Read-only |

There is **no backend server or database** in the MVP. All state lives on-chain. This removes a whole class of consistency and custody problems.

---

## 3. Repository layout

```
StellarVault/
├── contracts/
│   └── vault/
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs          # contract entrypoints
│           ├── storage.rs      # storage keys, getters/setters, TTL handling
│           ├── math.rs         # pure share-pricing functions (unit tested)
│           ├── errors.rs       # VaultError enum
│           ├── events.rs       # event definitions
│           └── test/
│               ├── setup.rs    # test fixtures (env, token, users)
│               ├── deposit.rs
│               ├── withdraw.rs
│               ├── auth.rs
│               ├── rounding.rs
│               └── invariants.rs
├── app/                        # web app (Vite + React + TS)
│   └── src/
│       ├── config/             # network, contract IDs, asset IDs
│       ├── lib/                # wallet, tx pipeline, amount formatting
│       ├── hooks/              # useWallet, useVault, useTx
│       └── components/         # Connect, Stats, Position, Deposit, Withdraw, TxStatus, History
├── scripts/
│   ├── deploy.sh               # build + deploy + record contract ID
│   └── demo.sh                 # 3-wallet lifecycle on Testnet, writes evidence file
├── docs/
│   ├── ARCHITECTURE.md                 # this file
│   ├── SMART_CONTRACT_ARCHITECTURE.md  # contract design, share math, auth
│   ├── DEPLOYMENT.md                   # (planned) contract ID, USDC address, deploy tx
│   ├── TESTNET_EVIDENCE.md             # (planned) tx hashes + explorer links
│   └── TEST_RESULTS.md                 # (planned) `cargo test` output
└── README.md                           # setup and run instructions
```

---

## 4. Technology choices

| Layer | Choice | Why |
|---|---|---|
| Contract | Rust + `soroban-sdk` (latest stable, pinned) | Native Soroban toolchain |
| Build/deploy | `stellar` CLI (`stellar contract build/deploy/invoke`) | Official tooling; also generates TS bindings |
| Asset | Circle Testnet USDC via its Stellar Asset Contract (SAC) | Matches the requirement; standard token interface |
| Frontend | Vite + React + TypeScript, Motion (`motion/react`) | Static SPA, no server; route-level code splitting; SDK and wallet kit lazy-loaded |
| Chain SDK | `@stellar/stellar-sdk` (`rpc.Server`) | Simulation, assembly, submission and polling |
| Wallets | `@creit.tech/stellar-wallets-kit` | One API for Freighter, xBull, Albedo, Lobstr, Hana, etc. |
| Contract client | Thin hand-written layer over `@stellar/stellar-sdk/rpc` + `/base` (`app/src/lib/stellar.ts`) | Smaller bundle; reads are free simulations, writes are simulated → signed → sent → polled |
| Hosting | Vercel or Netlify (static) | Free, gives a demo URL |
| Explorer | `https://stellar.expert/explorer/testnet` | Public verification links |

### Network constants

| Key | Value |
|---|---|
| Network | Stellar Testnet |
| Passphrase | `Test SDF Network ; September 2015` |
| RPC | `https://soroban-testnet.stellar.org` |
| Horizon (trustlines, classic balances) | `https://horizon-testnet.stellar.org` |
| USDC issuer (Circle Testnet) | `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` |
| USDC SAC contract ID | Derive and record at deploy time: `stellar contract id asset --asset USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 --network testnet` |
| USDC decimals | 7 (all amounts are integers in 10⁻⁷ USDC) |

> Check the issuer against Circle's current docs before deploying. Testnet assets can be reset.

---

## 5. Core flows

### 5.1 Connect wallet

1. User clicks **Connect**. Stellar Wallets Kit opens its wallet picker.
2. The app gets back the user's **public key only**. It never asks for a secret key or recovery phrase.
3. The app checks the wallet's network is Testnet and warns if it isn't.
4. The app loads the user's USDC trustline and balance (Horizon) and their vault shares (contract read).
5. **Disconnect** clears the kit session and all in-memory user state.

**Trustline onboarding:** a wallet needs a USDC trustline before it can hold Testnet USDC. If the trustline is missing, the app offers a one-click `changeTrust` transaction (signed by the wallet) and links to Circle's faucet (`https://faucet.circle.com`, select Stellar Testnet) to get USDC.

### 5.2 Deposit

```mermaid
sequenceDiagram
    actor U as User
    participant A as Web App
    participant W as Wallet
    participant R as Stellar RPC
    participant V as Vault
    participant T as USDC SAC

    U->>A: enter amount (e.g. "25.5")
    A->>A: validate (>0, ≤7 decimals, ≤ USDC balance) and parse to i128 base units
    A->>R: simulate vault.deposit(user, amount)
    R-->>A: footprint, fees, auth entries, preview of shares
    A->>U: show "You will receive ≈ N shares"
    A->>W: signTransaction(assembled XDR)
    W->>U: approve?
    U-->>W: approve
    W-->>A: signed XDR
    A->>R: sendTransaction
    A->>R: poll getTransaction(hash)
    R->>V: execute deposit
    V->>V: from.require_auth()
    V->>T: transfer(user → vault, amount)
    V->>V: mint shares, update totals, emit deposit event
    R-->>A: SUCCESS + return value (shares minted)
    A->>A: refresh totals and user shares, add hash to history
    A->>U: success + explorer link
```

### 5.3 Withdraw (redeem shares or withdraw an exact amount)

The UI has a toggle:

- **Redeem shares**: the user enters a share amount and the contract calls `redeem(owner, shares, receiver)`. The UI shows the USDC estimate from `preview_redeem`.
- **Withdraw USDC**: the user enters a USDC amount and the contract calls `withdraw(owner, assets, receiver)`. The UI shows the shares that will be burned, from `preview_withdraw`.

The rest of the pipeline matches deposit: simulate, sign, submit, poll. The contract checks `owner.require_auth()`, burns the shares, updates the totals, transfers USDC to `receiver` and emits a withdraw event. The app then shows the USDC actually received, taken from the transaction's return value or event.

### 5.4 Reading state

Read-only calls (`total_assets`, `total_shares`, `shares_of`, `preview_*`, `asset`) run through **simulation only**. They are free, need no signature, and are never submitted. The app re-reads state:

- on connect,
- after each confirmed transaction,
- on a light polling interval (for example every 15 s while the tab is visible), so that other users' deposits show up.

---

## 6. Frontend architecture

```mermaid
flowchart TB
    subgraph UI[Components]
        C[ConnectButton]
        S[VaultStats<br/>total assets, total shares, asset, network]
        P[PositionCard<br/>my shares, redeemable USDC]
        D[DepositForm]
        WF[WithdrawForm<br/>shares ⇄ USDC toggle]
        TS[TxStatus]
        H[TxHistory]
    end
    subgraph Hooks
        UW[useWallet]
        UV[useVault]
        UT[useTx]
    end
    subgraph Lib
        WK[wallet.ts<br/>StellarWalletsKit]
        TX[tx.ts<br/>simulate → sign → send → poll]
        AM[amount.ts<br/>string ⇄ bigint, 7 dp]
        VC[vault-client bindings]
    end
    C --> UW --> WK
    S --> UV
    P --> UV
    D --> UT
    WF --> UT
    UT --> TX --> VC
    UV --> VC
    TX --> WK
    TS --> UT
    H --> UT
```

### Transaction pipeline (`lib/tx.ts`)

One shared state machine handles every write:

```
idle → validating → simulating → awaiting_signature → submitting → pending → success
                         │                │                │           │
                         └──── failed (with decoded reason) ◄──────────┘
```

- **Simulation failure** (for example `InsufficientShares`): the transaction is not sent, and the decoded contract error is shown in plain language.
- **User rejects signature**: the state returns to idle with a "Signature declined" notice.
- **Pending**: the app polls `getTransaction` until `SUCCESS` or `FAILED`, with a timeout and a link to the hash on the explorer.
- **Success**: the app shows the hash and explorer link, parses the return value (shares minted or USDC received) and refreshes state.

### Amount handling

- Amounts are **never** stored as JS floats. User input strings are parsed to `bigint` base units (`"25.5"` → `255000000n`) and formatted back for display.
- Validation before simulation: required, numeric, > 0, at most 7 decimals, ≤ the wallet's USDC balance (deposit) or ≤ the user's shares or redeemable USDC (withdraw).
- The contract checks everything again. Frontend validation is only for user experience.

### Transaction history

- Hashes of the user's own transactions are kept in `localStorage`, keyed by address and contract ID. These are hashes only, never secrets.
- Optionally, recent vault events can be pulled from RPC `getEvents`. RPC event retention is limited, so the explorer link is the long-term record.
- Explorer link format: `https://stellar.expert/explorer/testnet/tx/<hash>`.

---

## 7. Authorization and key-handling model

| Concern | Design |
|---|---|
| Private keys and seed phrases | Never requested, typed, stored or sent by the app. Signing happens only inside the wallet. |
| Who can deposit | Anyone, for themselves: `from.require_auth()` |
| Who can withdraw | Only the share owner: `owner.require_auth()`. Calling with someone else's address fails host-level auth. |
| Where funds can go | To the `receiver` the owner signed for. The receiver is part of the signed invocation and can't be swapped. |
| Admin powers | The admin is recorded at deploy time. The MVP has **no** admin function that can move user funds or change balances. |
| Front-end tampering | A malicious UI can at worst propose a bad transaction. The wallet shows the invocation and the user must approve it. Auth entries bind function, arguments and contract ID. |
| Network mix-ups | The app pins the Testnet passphrase and contract ID in config and refuses to submit if the wallet reports another network. |

Details of the on-chain auth tree are in the [contract doc §6](./SMART_CONTRACT_ARCHITECTURE.md#6-authorization-model).

---

## 8. Consistency and failure handling

Soroban transactions are **atomic**. If any step fails (auth, token transfer, an invariant check, or a returned `Err`), every state change in the transaction is rolled back, including the token transfer. This gives the following guarantees:

- Shares are never minted for a deposit whose transfer failed.
- Shares are never burned for a withdrawal whose payout failed.
- A failed or rejected transaction leaves `total_assets`, `total_shares` and every balance unchanged.

The frontend never updates balances optimistically. It shows new numbers only after reading them back from chain after `SUCCESS`.

---

## 9. Deployment pipeline

```mermaid
flowchart LR
    A[cargo test] --> B[stellar contract build]
    B --> C[stellar contract deploy<br/>-- --admin G… --asset C…USDC]
    C --> D[record contract ID + deploy tx hash<br/>→ docs/DEPLOYMENT.md, app/.env]
    D --> F[build app → Vercel/Netlify]
    F --> G[scripts/demo.sh<br/>3 wallets, deposits, withdrawals, rejected ops]
    G --> H[docs/TESTNET_EVIDENCE.md]
```

Steps:

1. `stellar keys generate deployer --network testnet --fund`
2. Derive the USDC SAC ID (see §4) and save it as `USDC_CONTRACT_ID`.
3. `stellar contract build`
4. `stellar contract deploy --wasm target/wasm32v1-none/release/stellar_vault.wasm --source deployer --network testnet -- --admin <deployer G-address> --asset $USDC_CONTRACT_ID`
5. Record the contract ID, wasm hash and deploy/upload transaction hashes in `docs/DEPLOYMENT.md`.
6. Generate the bindings, set `VITE_VAULT_CONTRACT_ID` and `VITE_USDC_CONTRACT_ID`, build and host the app.

---

## 10. Verification plan (acceptance evidence)

| Requirement | How we prove it | Evidence |
|---|---|---|
| Contract deployed on Testnet | Contract ID opens on the explorer; `stellar contract invoke … -- asset` returns the USDC SAC | `DEPLOYMENT.md` |
| ≥3 wallets deposit | Alice, Bob and Carol each deposit (CLI identities or browser wallets) | Tx hashes + links |
| Shares follow the formula | Each deposit's expected shares (computed from the totals before the tx) is compared with the event and return value | Table in `TESTNET_EVIDENCE.md` |
| Balances and supply update | `shares_of` for each user and `total_shares` read after each step; sum check | Snapshot table |
| ≥2 withdrawals | One partial redeem and one full redeem; receiver's USDC balance delta matches | Tx hashes + balance deltas |
| Unauthorized withdrawal rejected | Bob signs `redeem(owner = Alice, …)`. Auth fails and the tx is rejected. | Failed simulation/tx output + unchanged state |
| Over-redeem rejected | Carol redeems more than she owns and gets `InsufficientShares` | Error output + unchanged state |
| Failed tx leaves accounting unchanged | Totals read before and after each rejected op are identical | Before/after table |
| Full lifecycle in the web app | Recorded screen capture: connect → deposit → view shares → withdraw → explorer | Video + screenshots |
| Automated tests | `cargo test` output | `TEST_RESULTS.md` |

---

## 11. Documentation map (deliverables)

| Deliverable | Location |
|---|---|
| Source code | Public GitHub repo (this repo) |
| Setup and installation | `README.md` |
| System architecture and authorization | `docs/ARCHITECTURE.md` |
| Contract architecture, share math and rounding | `docs/SMART_CONTRACT_ARCHITECTURE.md` |
| Contract ID, USDC address, deploy tx | `docs/DEPLOYMENT.md` |
| Test results | `docs/TEST_RESULTS.md` |
| Tx hashes and explorer links | `docs/TESTNET_EVIDENCE.md` |
| Demo URL, screenshots, video | `README.md` (top section) + `docs/media/` |

---

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Testnet reset wipes the contract and balances | Scripts are fully reproducible; redeploy and rerun `demo.sh` |
| Circle Testnet USDC issuer changes | Issuer and SAC ID live in config, not hard-coded in the contract |
| Persistent storage entries expire (state archival) | Contract extends TTL on every touch; archived entries can be restored, so balances are not lost |
| Users lack a trustline or USDC | In-app trustline button and faucet link |
| Wallet on the wrong network | Network check before every submit |
| RPC event retention is short | Explorer links and the evidence doc are the long-term record |
