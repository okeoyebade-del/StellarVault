# StellarVault: Testnet Evidence

Every transaction below can be checked independently on Stellar Expert (Testnet).
Amounts are shown in USDC; on-chain values use 7 decimals (`1 USDC = 10,000,000` base units).

| | |
|---|---|
| Vault contract | [`CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4`](https://stellar.expert/explorer/testnet/contract/CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4) |
| USDC (SAC) | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA), issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` |
| Date | 2026-11-28 |

## Wallets

| Name | Address |
|---|---|
| Alice | [`GBFPN3UNWG5PLDE2JX73QOUFHV7EE663JODMYOFA2K2KHE7CJBX4DBH7`](https://stellar.expert/explorer/testnet/account/GBFPN3UNWG5PLDE2JX73QOUFHV7EE663JODMYOFA2K2KHE7CJBX4DBH7) |
| Bob | [`GCHILOI2HIDPQ7VKUCSBZ4ZK7JDQZAZ3TBEZ2N5QTFMQBKUZRRIZIG7S`](https://stellar.expert/explorer/testnet/account/GCHILOI2HIDPQ7VKUCSBZ4ZK7JDQZAZ3TBEZ2N5QTFMQBKUZRRIZIG7S) |
| Carol | [`GCUFBLPGNVJTZILKS5PSUXEEGVVF52ARDFHO2KIDYWCIQD6Y22THFOKC`](https://stellar.expert/explorer/testnet/account/GCUFBLPGNVJTZILKS5PSUXEEGVVF52ARDFHO2KIDYWCIQD6Y22THFOKC) |

Funding: Alice received 20 USDC from Circle's faucet ([`a939445f…`](https://stellar.expert/explorer/testnet/tx/a939445f9dc7ece5dc7e4db18ea1d995ce095e45acde418d514dc53c9a09b87b)), then sent 7 USDC to Bob ([`059976bc…`](https://stellar.expert/explorer/testnet/tx/059976bc7e13ac389b7cf580ce97c90f52a4797067c48c1af172e20e2fcb004e)) and 6 USDC to Carol ([`264eddb0…`](https://stellar.expert/explorer/testnet/tx/264eddb01a61d2649e7679331569f8aa5e0449d0fb37c986f4aa7789f901c27c)).

## 1. Deposits (3 wallets)

Shares are computed from the totals immediately before each deposit: initial deposit `s = a`; later deposits `s = floor(a × S / A)`.

| # | Wallet | Deposit | A, S before | Expected shares | Minted (event) | A, S after | Tx | Ledger |
|---|---|---|---|---|---|---|---|---|
| D1 | Alice | 5.0 | 0, 0 | 5.0 (initial, 1:1) | 5.0 ✅ | 5.0, 5.0 | [`4bf98532…b783`](https://stellar.expert/explorer/testnet/tx/4bf98532a3948078e3940c1a5bca841069a5513b54aabf1b5788e9bced01b783) | 5971965 |
| D2 | Bob | 4.0 | 5.0, 5.0 | ⌊4.0 × 5.0 / 5.0⌋ = 4.0 | 4.0 ✅ | 9.0, 9.0 | [`7935a40c…d0e3`](https://stellar.expert/explorer/testnet/tx/7935a40c239586521bd9f9f9e1f6f2254c01b201e5467e3bd84f07725e54d0e3) | 5971969 |
| D3 | Carol | 3.0 | 9.0, 9.0 | ⌊3.0 × 9.0 / 9.0⌋ = 3.0 | 3.0 ✅ | 12.0, 12.0 | [`3bf8a97b…16a7`](https://stellar.expert/explorer/testnet/tx/3bf8a97b88034479cf3df06bf471cc7027a4d10dd0f2e10cda6148310af716a7) | 5971970 |

**Snapshot after deposits:** total_assets = 12.0, total_shares = 12.0, vault USDC balance = 12.0. Alice 5.0 + Bob 4.0 + Carol 3.0 = 12.0 shares ✅

## 2. Withdrawals

| # | Wallet | Call | Paid out | Shares burned | A, S after | Tx | Ledger |
|---|---|---|---|---|---|---|---|
| W1 | Alice | `redeem` 2.0 shares (partial) | 2.0 | 2.0 | 10.0, 10.0 | [`02e75daf…37ea`](https://stellar.expert/explorer/testnet/tx/02e75daf227e1efeb81ac39ae91eeac3c5dda902ea6c1e12b358ec68eef937ea) | 5971975 |
| W2 | Bob | `redeem` 4.0 shares (**full** redemption) | 4.0 | 4.0 | 6.0, 6.0 | [`d86da4b2…64f1`](https://stellar.expert/explorer/testnet/tx/d86da4b2227d1894371c922718c9d2d3eafb507454962ee79a4628a7e8f064f1) | 5971977 |
| W3 | Alice | `withdraw` exactly 1.0 USDC | 1.0 | 1.0 | 5.0, 5.0 | [`84b34185…3926`](https://stellar.expert/explorer/testnet/tx/84b34185d193a6676d77e45e7a3b91a9a216c728d065eedd497698b2a6ad3926) | 5971979 |
| W4 | Carol | `redeem` 1.0 share | 1.0 | 1.0 | 4.0, 4.0 | [`cf52c1e5…82f2`](https://stellar.expert/explorer/testnet/tx/cf52c1e50fecb05117c9d838c7e9d1b228d194e0b316b1aa252314d7e40a82f2) | 5972013 |

After W2, Bob's wallet held exactly the 7.0 USDC he started with and he had 0 shares.

## 3. Rejected operations

### 3a. On-chain failed transactions (submitted to the network and recorded as failed)

| # | Attempt | Result | Tx | Ledger |
|---|---|---|---|---|
| R1 | **Unauthorized withdrawal.** Bob submits `redeem(owner = Alice, 2.0 shares, receiver = Bob)`, signed with Bob's key only | ❌ `failed account authentication` for Alice's address inside `require_auth` (`Error(Auth, InvalidAction)`) | [`c1f67bd0…a49c`](https://stellar.expert/explorer/testnet/tx/c1f67bd0a18de38a2c6c85155cc4ddca3d8daa2e34c9215486e7039cbc75a49c) | 5972008 |
| R2 | **Redeem more than owned.** Carol pre-signed `redeem` of 3.0 shares, then redeemed 1.0 (W4), so the stale tx asks for 3.0 while she holds 2.0 | ❌ `Error(Contract, #4)` = `InsufficientShares` | [`b7dcabbb…1f2a`](https://stellar.expert/explorer/testnet/tx/b7dcabbbf94c810c6659c63fb59ccf7e301046a92da77fcaff51a54900791f2a) | 5972077 |

**Accounting unchanged by R2.** The snapshot immediately before and after is identical:

| | Before R2 | After R2 |
|---|---|---|
| total_assets / total_shares | 4.0 / 4.0 | 4.0 / 4.0 |
| vault USDC balance | 4.0 | 4.0 |
| Alice shares / wallet | 2.0 / 5.0 | 2.0 / 5.0 |
| Bob shares / wallet | 0 / 7.0 | 0 / 7.0 |
| Carol shares / wallet | 2.0 / 4.0 | 2.0 / 4.0 |

### 3b. Rejected at simulation (no transaction submitted)

| Attempt | Result |
|---|---|
| Bob's CLI holding only Bob's key tries `redeem(owner = Alice)` | Refused before building: `Missing signing key for account GBFPN3…` (Alice) |
| Deposit 0 | `Error(Contract, #1)` = `InvalidAmount` |
| Carol redeems 3.0 shares while holding 2.0 | `Error(Contract, #4)` = `InsufficientShares` |
| Carol deposits 10.0 USDC while holding 4.0 | `Error(Contract, #10)`, raised by the USDC token contract (insufficient balance). The whole vault call reverts, so no shares are minted. |
| Alice withdraws 5.0 USDC when the vault holds 4.0 | `Error(Contract, #5)` = `InsufficientAssets` |

## 4. Final state (independently readable)

| | Value |
|---|---|
| `total_assets` | 40,000,000 (4.0 USDC) |
| `total_shares` | 40,000,000 |
| USDC balance of vault contract | 40,000,000 ✅ equals `total_assets` |
| `shares_of(Alice)` + `shares_of(Bob)` + `shares_of(Carol)` | 20,000,000 + 0 + 20,000,000 = 40,000,000 ✅ equals `total_shares` |

Conservation check: the wallets started with 20.0 USDC in total. Now Alice has 5.0, Bob 7.0 and Carol 4.0 in their wallets, plus 4.0 in the vault, which adds back to 20.0 ✅

## 5. Test-harness incident (disclosed for transparency)

The first unauthorized-withdrawal attempt ([`f82da0fe…f480`](https://stellar.expert/explorer/testnet/tx/f82da0fe607bbf4c24522b891ea1b19f33c182584dde1f8a2b31d367092cf480), ledger 5971985) **succeeded**, which was not the intended outcome. This was not a contract flaw. Decoding the envelope shows its Soroban auth entry for Alice's address carries a **valid signature from Alice's own key** (public key `4af6ee8d…6fc1`, which decodes from `GBFPN3…`). The stellar CLI had all three demo keys in its local keystore and automatically signed the auth entry for Alice. In effect, Alice authorized the redeem, and the contract correctly accepted it.

Remediation:
- Bob returned the 2.0 USDC to Alice ([`d1fba185…d1af`](https://stellar.expert/explorer/testnet/tx/d1fba1853ce4111e56872e43106eb3e880e6ab11b71ec9c1b6ef5c0af0a1d1af)) and Alice re-deposited it ([`5bb4632c…e7ca`](https://stellar.expert/explorer/testnet/tx/5bb4632c4742b598bd8c3991ece644ef9a6100c4f2c3e0b6851ff887f772e7ca), minted 2.0 shares). This restored the exact pre-incident state (A = S = 5.0, Alice 2.0 shares, Carol 3.0).
- The attack was rerun from a CLI config holding **only Bob's key** (R1 above) and was rejected on-chain.

Lesson for anyone reproducing this: when demonstrating unauthorized calls, make sure the attacker's tooling cannot reach the victim's key.

## 6. Web app, end to end

These transactions were made through the StellarVault web app (`app/`), using the real UI: ticket → tracker → receipt → live balances. The run used the dev-only e2e signer (`npm run dev:e2e`) with Carol's demo wallet. That signer exists only in the local `e2e` dev mode and is absent from production builds.

| # | Action in the app | Result shown in the app | Tx | Ledger |
|---|---|---|---|---|
| A1 | Deposit **0.3333333 USDC** (all 7 decimals) | Receipt: 0.3333333 shares; Carol 2.00 → 2.3333333; vault 4.3333333; books match | [`ec78d1bc…131e`](https://stellar.expert/explorer/testnet/tx/ec78d1bc2f4c7bb617930bef1536951562af0ef4fb42e373db80a2db3101131e) | 5973342 |
| A2 | Withdraw exactly **1.3333333 USDC** ("Amount in USDC", shares rounded up) | Receipt: 1.3333333 shares handed back; Carol 2.3333333 → 1.00; vault 3.00 | [`4bae2b92…5884`](https://stellar.expert/explorer/testnet/tx/4bae2b922792b221eedfb458a03a4720b0b7a85151da41a1ff65a7384bf55884) | 5973352 |
| A3 | Security → "Try to take someone else's shares" (Carol redeems Alice's 2.00) | "Refused, as expected. Only the owner can sign for these shares." + REJECTED | [`855de442…cf7d`](https://stellar.expert/explorer/testnet/tx/855de442e443e0969ecef022f7b3117fb68cc63ce9ddb760c9e9f9ac2562cf7d) (FAILED) | 5973360 |
| A4 | Withdraw 5 USDC while holding 2.3333333 | Blocked before the wallet opened: "You can withdraw up to 2.3333333 USDC" | none (nothing sent) | — |
| A5 | Security → "Ask for more than you own" (free simulation) | "The contract said no: You don't have that many shares." | none (simulation) | — |

State after A1–A3: vault 3.00 USDC = 3.00 shares (Alice 2.00, Carol 1.00); the ledger in the app reads "14.3333333 in − 11.3333333 out = 3.00 ✓ matches the vault".

### Recorded demo run

The walkthrough in [`docs/media/demo.gif`](media/demo.gif) was recorded against Testnet, and its transactions are public:

| # | Action in the app | Result | Tx | Ledger |
|---|---|---|---|---|
| B1 | Deposit 0.50 USDC | Receipt printed; Carol 1.00 → 1.50; vault 3.50 | [`5182acb7…76b2`](https://stellar.expert/explorer/testnet/tx/5182acb7764085366de6f8deadb842292f5d76e8a4c38a0cf799f985cc7c76b2) | 5973650 |
| B2 | Hand back 0.50 shares ("Amount in shares") | Receipt: 0.50 USDC out; Carol 1.50 → 1.00; vault 3.00 | [`3cdd5227…14d7`](https://stellar.expert/explorer/testnet/tx/3cdd522771fc73f32712292eeac8672938f1a314c9879dac3f80b680d6e914d7) | 5973657 |
| B3 | Try to take another holder's shares | Refused on-chain; REJECTED shown in the app | [`81329218…97c4`](https://stellar.expert/explorer/testnet/tx/813292181cd2d5087cd6b19115849551646a3db6c8063ca92d700fc370bc97c4) (FAILED) | 5973664 |

### Demo video run

The video [`docs/media/stellarvault-demo.mp4`](media/stellarvault-demo.mp4) (87 s, 1440×900) was recorded in real time against Testnet by [`scripts/record-demo.mjs`](../scripts/record-demo.mjs). Its transactions:

| # | Action in the app | Tx | Ledger |
|---|---|---|---|
| C1 | Deposit 0.25 USDC → receipt, Carol 1.00 → 1.25 | [`240c3984…d535`](https://stellar.expert/explorer/testnet/tx/240c39846d6a06ab1c465cececd7e1ed7cf1b291ca036ab54b2dd94edf64d535) | 5973845 |
| C2 | Hand back 0.25 shares → receipt, Carol 1.25 → 1.00 | [`933561b5…a5f0`](https://stellar.expert/explorer/testnet/tx/933561b572399cd9b0145f695f6f121d742fb227fd9d5bcea00ade2191aba5f0) | 5973848 |
| C3 | Take another holder's shares → REJECTED | [`9fc0228c…eb5d`](https://stellar.expert/explorer/testnet/tx/9fc0228c791d6331730876ff27144ce3003f23b1d1b0dcc9df86fb54555aeb5d) (FAILED) | 5973854 |

A first take of the video ran the same three steps ([`029f5fff`](https://stellar.expert/explorer/testnet/tx/029f5fffc36f), [`df9473d5`](https://stellar.expert/explorer/testnet/tx/df9473d5dd83), [`719dfae5`](https://stellar.expert/explorer/testnet/tx/719dfae58714) FAILED) and was discarded because its captions ran ahead of the confirmations. Those transactions are real and appear in the ledger.

### Totals across all evidence

- Wallets that deposited: 3 (Alice, Bob, Carol).
- Successful deposits: 8 (D1, D2, D3, Alice's re-deposit, A1, B1, C1, plus the first video take).
- Successful withdrawals: 9 (W1–W4, A2, B2, C2, the first video take, plus the disclosed f82da0fe).
- Rejected on-chain: 6 (R1, R2, A3, B3, C3, plus the first video take).
