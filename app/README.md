# StellarVault web app

React + TypeScript (Vite) frontend for the StellarVault Soroban contract on Stellar Testnet. Neo-brutal v3 design, Framer Motion (`motion/react`), Stellar Wallets Kit.

## Run

```bash
cd app
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/
```

Defaults point at the deployed contract. To use another deployment, copy `.env.example` to `.env` and change the `VITE_*` values.

## What talks to what

| File | Role |
|---|---|
| `src/lib/stellar.ts` | RPC reads (free simulations), building and simulating write transactions, submit and poll, reading the vault's events |
| `src/lib/wallet.ts` | Stellar Wallets Kit: connect, sign, network check. The app never sees secret keys. |
| `src/lib/amount.ts` | Exact 7-decimal bigint maths, with the same floor and ceil rounding as the contract |
| `src/lib/errors.ts` | Turns contract, auth and wallet errors into plain sentences |
| `src/state/useTx.ts` | One state machine for every write: checking → approve in wallet → sending → confirmed / failed / cancelled |
| `src/state/vault.tsx` | Live vault totals, events, your position and account; refreshes every 15 s while the tab is visible |
| `src/components/Ticket.tsx` | Deposit and withdraw ticket. Its button always names the blocker, receipts are built from the confirmed on-chain event, and balances roll only after the receipt prints. |

## Routes

`#/` landing · `#/vault` · `#/deposit` · `#/withdraw` · `#/ledger` · `#/security` · `#/docs`

## Using it

1. Install a Stellar wallet (Varial, formerly Freighter; xBull; Lobstr; and others) and set it to Testnet.
2. Launch the app → Connect wallet.
3. The deposit button walks you through any missing step: free test XLM, turning on USDC (a one-time trustline), then test USDC from [Circle's faucet](https://faucet.circle.com).
4. Deposit, watch the receipt print, then withdraw.
