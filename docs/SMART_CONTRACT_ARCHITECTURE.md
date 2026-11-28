# StellarVault: Smart Contract Architecture

> Status: **Implemented** in [`contracts/vault`](../contracts/vault) (soroban-sdk 30). 46 tests passing; see §10. For the system view, see [ARCHITECTURE.md](./ARCHITECTURE.md).

## 1. Design goals

1. **Correct proportional ownership.** Every share is a fixed fraction of the vault's assets.
2. **Atomic and consistent.** Accounting changes only when the matching token transfer succeeds.
3. **Owner-only withdrawals.** Only the share owner can burn their shares.
4. **Rounding never favors the caller.** Remainders stay in the vault, so no one can extract value through rounding.
5. **Small and auditable.** One asset, no admin control over funds, no external integrations.

### Key decisions

| Decision | Choice | Reason |
|---|---|---|
| Initialization | `__constructor(admin, asset)` runs once, atomically, at deploy | Duplicate initialization is impossible. No front-running window between deploy and init. |
| Asset accounting | Track `TotalAssets` **internally**. Don't read `token.balance(vault)`. | Direct "donation" transfers can't change the share price, which blocks the classic first-depositor inflation attack. |
| Share representation | Internal, non-transferable ledger (`Shares(Address) → i128`) | Simplest correct MVP. Can become a SEP-41 token later. |
| API style | ERC-4626-like: `deposit`, `redeem`, `withdraw`, `preview_*` | Familiar semantics, clear rounding rules |
| Errors | `#[contracterror]` enum returned via `Result` | Clear failure reasons. Returning `Err` reverts the whole invocation. |
| Math | `i128` with checked multiply, floor/ceil division in a pure `math.rs` | Overflow-safe, and the rounding logic can be unit-tested on its own |

---

## 2. Module structure

```mermaid
flowchart TB
    LIB[lib.rs<br/>#contract / #contractimpl<br/>entrypoints] --> ST[storage.rs<br/>DataKey, get/set, TTL bumps]
    LIB --> MA[math.rs<br/>pure share pricing<br/>no Env]
    LIB --> ER[errors.rs<br/>VaultError]
    LIB --> EV[events.rs<br/>Deposit / Withdraw]
    LIB --> TK[soroban_sdk::token::TokenClient<br/>USDC SAC]
    TEST[test/*] -.-> LIB
    TEST -.-> MA
```

`math.rs` has no `Env` dependency, so rounding edge cases can be tested with arbitrary totals. This matters because the MVP has no yield, so the on-chain price stays 1:1 and an integration test alone would never reach those cases (see §5.5).

---

## 3. Storage layout

```rust
#[contracttype]
pub enum DataKey {
    Admin,              // Address   (instance)
    Asset,              // Address   (instance), USDC SAC contract ID
    Decimals,           // u32       (instance), asset decimals read at deploy; shares use the same
    TotalAssets,        // i128      (instance), USDC base units held for share holders
    TotalShares,        // i128      (instance), outstanding shares
    Shares(Address),    // i128      (persistent), per-user share balance
}
```

| Key | Storage type | Why |
|---|---|---|
| `Admin`, `Asset`, `Decimals`, `TotalAssets`, `TotalShares` | **Instance** | Small, global, read on every call. Shares the contract instance's TTL. |
| `Shares(user)` | **Persistent** | One entry per user. Must never be lost (archived entries can be restored). |

**TTL policy:** every entrypoint extends the instance TTL, and every touched `Shares(user)` entry gets its persistent TTL extended (instance: bumped to 30 days when below 29; balances: bumped to 60 days when below 45). Constants live in `storage.rs`.

A zero balance is represented by **removing** `Shares(user)`. This keeps storage tidy and makes the "full redemption" state clear.

---

## 4. Public interface

```rust
#[contractimpl]
impl Vault {
    // --- lifecycle ---
    fn __constructor(env: Env, admin: Address, asset: Address);

    // --- state-changing ---
    fn deposit (env: Env, from:  Address, assets: i128)                    -> Result<i128, VaultError>; // returns shares minted
    fn redeem  (env: Env, owner: Address, shares: i128, receiver: Address) -> Result<i128, VaultError>; // returns assets paid out
    fn withdraw(env: Env, owner: Address, assets: i128, receiver: Address) -> Result<i128, VaultError>; // returns shares burned

    // --- views (simulation only) ---
    fn asset(env: Env)                   -> Address;
    fn admin(env: Env)                   -> Address;
    fn decimals(env: Env)                -> u32;
    fn total_assets(env: Env)            -> i128;
    fn total_shares(env: Env)            -> i128;
    fn shares_of(env: Env, user: Address) -> i128;
    fn assets_of(env: Env, user: Address) -> i128;   // = preview_redeem(shares_of(user))
    fn preview_deposit (env: Env, assets: i128) -> Result<i128, VaultError>;
    fn preview_redeem  (env: Env, shares: i128) -> Result<i128, VaultError>;
    fn preview_withdraw(env: Env, assets: i128) -> Result<i128, VaultError>;
}
```

### Errors

```rust
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum VaultError {
    InvalidAmount       = 1, // amount <= 0
    ZeroSharesMinted    = 2, // deposit too small to mint ≥1 share
    ZeroAssetsRedeemed  = 3, // redeem too small to pay ≥1 base unit
    InsufficientShares  = 4, // owner tries to burn more than they hold
    InsufficientAssets  = 5, // requested assets exceed vault total_assets
    Overflow            = 6, // checked arithmetic failed
    InconsistentState   = 7, // defensive: shares>0 xor assets>0
    InvalidReceiver     = 8, // payout receiver is the vault itself
}
```

Unauthorized calls do **not** use a custom error. `require_auth()` fails at host level and aborts the invocation, which is the standard Soroban behavior.

---

## 5. Share accounting

### 5.1 Units

- USDC on Stellar has **7 decimals**. `1 USDC = 10_000_000` base units.
- Shares also use **7 decimals**, and the first deposit mints shares 1:1 with base units.
- All values are `i128`. Inputs must be `> 0`.

Notation: `A` = `total_assets`, `S` = `total_shares`, `a` = asset amount, `s` = share amount.

### 5.2 Formulas

| Operation | Vault state | Formula | Rounding |
|---|---|---|---|
| **deposit** (initial) | `S == 0` and `A == 0` | `s = a` | exact |
| **deposit** (subsequent) | `S > 0`, `A > 0` | `s = floor(a × S / A)` | **down**: user gets ≤ fair shares |
| **redeem** (shares in) | `S > 0` | `a = floor(s × A / S)` | **down**: user gets ≤ fair assets |
| **withdraw** (assets out) | `S > 0` | `s = ceil(a × S / A)` | **up**: user burns ≥ fair shares |

Every rounding goes **in favor of the vault**, which means in favor of the remaining share holders. So the per-share value `A / S` can never decrease because of rounding.

Guards:

- deposit: if `s == 0`, return `ZeroSharesMinted` (shares are never zero-priced and value is never taken from depositors for nothing).
- redeem: if `a == 0`, return `ZeroAssetsRedeemed` (dust shares are never burned for nothing).
- If exactly one of `S` or `A` is 0, return `InconsistentState`. With internal accounting this should be unreachable, but the check is there anyway.

**Over-burn guard:** after any redeem/withdraw the vault re-checks that the totals are both zero or both positive. At a non-1:1 price, a `withdraw` whose rounded-up share count would burn *all* shares while leaving assets behind is rejected (`InconsistentState`) instead of stranding those assets. This cannot happen at the MVP's 1:1 price.

**Full redemption is exact.** When `s == S`, `floor(S × A / S) = A`, so the last holder gets everything and the vault returns to `A = 0, S = 0`. The next deposit then uses the initial-deposit rule again.

### 5.3 Pure math (`math.rs`)

```rust
pub fn mul_div_floor(x: i128, y: i128, d: i128) -> Result<i128, VaultError> {
    let p = x.checked_mul(y).ok_or(VaultError::Overflow)?;
    Ok(p / d)                                   // x,y,d > 0 → truncation == floor
}

pub fn mul_div_ceil(x: i128, y: i128, d: i128) -> Result<i128, VaultError> {
    let p = x.checked_mul(y).ok_or(VaultError::Overflow)?;
    Ok((p + d - 1) / d)                         // checked_add in real impl
}

pub fn shares_for_deposit(a: i128, total_a: i128, total_s: i128) -> Result<i128, VaultError>;
pub fn assets_for_redeem (s: i128, total_a: i128, total_s: i128) -> Result<i128, VaultError>;
pub fn shares_for_withdraw(a: i128, total_a: i128, total_s: i128) -> Result<i128, VaultError>;
```

Overflow headroom: `i128::MAX ≈ 1.7 × 10³⁸`. Even 10¹⁵ USDC (10²² base units) squared is 10⁴⁴, so checked multiplication is required, but any realistic Testnet amount is far inside the limit.

### 5.4 Worked example (prices at 1:1, which is the MVP reality)

| Step | Action | Calc | Alice | Bob | Carol | A | S |
|---|---|---|---|---|---|---|---|
| 0 | empty | — | 0 | 0 | 0 | 0 | 0 |
| 1 | Alice deposits 100 USDC | initial: s = 1,000,000,000 | 1.0e9 | | | 1.0e9 | 1.0e9 |
| 2 | Bob deposits 50 USDC | 5e8 × 1e9 / 1e9 = 5e8 | 1.0e9 | 5.0e8 | | 1.5e9 | 1.5e9 |
| 3 | Carol deposits 25 USDC | 2.5e8 × 1.5e9 / 1.5e9 | 1.0e9 | 5.0e8 | 2.5e8 | 1.75e9 | 1.75e9 |
| 4 | Alice redeems 40% (4e8 sh) | 4e8 × 1.75e9 / 1.75e9 = 4e8 | 6.0e8 | 5.0e8 | 2.5e8 | 1.35e9 | 1.35e9 |
| 5 | Bob redeems all (5e8 sh) | → 5e8 base = 50 USDC | 6.0e8 | 0 | 2.5e8 | 8.5e8 | 8.5e8 |

### 5.5 Rounding example (non-1:1 price, math-level test)

Suppose a future yield source made `A = 1_000`, `S = 3` (each share is worth 333.33 units):

- `deposit(500)` → `floor(500 × 3 / 1000) = 1` share (fair value 1.5). The 0.5 share of value stays with existing holders.
- `deposit(100)` → `floor(0.3) = 0`, which returns **ZeroSharesMinted**.
- `redeem(1)` → `floor(1000 / 3) = 333` (fair value 333.33). The remainder stays in the vault.
- `withdraw(334)` → `ceil(334 × 3 / 1000) = ceil(1.002) = 2` shares burned.

> **Why the MVP is always 1:1 on-chain:** `TotalAssets` changes only through `deposit` and `withdraw`/`redeem`, and both apply exact matching amounts while the price is 1. Direct USDC transfers to the contract are not counted (see §8). The general formulas are still implemented and tested so that adding yield later is not a rewrite.

---

## 6. Authorization model

| Entrypoint | Required auth | Notes |
|---|---|---|
| `__constructor` | — (runs inside the deploy tx) | Deployer chooses `admin` and `asset`; runs exactly once. Calls `asset.decimals()`, so deploying with a non-token address fails. |
| `deposit(from, …)` | `from.require_auth()` | The token's `transfer(from → vault)` also needs `from`'s auth. One wallet signature covers both, because the token call is a sub-invocation in the same auth tree. |
| `redeem(owner, …, receiver)` | `owner.require_auth()` | `receiver` is an argument inside the signed payload, so it can't be swapped. |
| `withdraw(owner, …, receiver)` | `owner.require_auth()` | Same as redeem |
| Views | none | Called through simulation |
| Payout `transfer(vault → receiver)` | Contract's own address | Soroban authorizes the current contract automatically when it is the direct invoker |

```mermaid
flowchart TB
    subgraph Signed by user wallet
        R[Vault.deposit from=G_USER, assets=a]
        R --> T[USDC.transfer from=G_USER, to=C_VAULT, amount=a]
    end
```

**Admin:** stored for future upgrade and governance. The MVP exposes **no** admin function that can move funds, mint or burn shares, or change the asset.

**Reentrancy:** Soroban forbids a contract from re-entering itself, and the only external call is to the standard USDC SAC. We still follow checks → effects → interactions ordering wherever it applies (§7).

---

## 7. Execution flows

### 7.1 `deposit(from, assets)`

```
1. from.require_auth()
2. require assets > 0                                  else InvalidAmount
3. (A, S) = load totals
4. shares = initial ? assets : floor(assets × S / A)   else Overflow / InconsistentState
5. require shares > 0                                  else ZeroSharesMinted
6. token.transfer(from, vault, assets)                 // traps if balance/trustline/auth insufficient
7. Shares(from) += shares; S += shares; A += assets    // checked_add
8. bump TTLs
9. emit Deposit { from, assets, shares }
10. return shares
```

The transfer (step 6) happens **before** shares are credited. If it fails, the invocation aborts and nothing from steps 7–9 is ever persisted. Because Soroban is atomic, the order does not change correctness, but the code reads in the natural "funds arrive, then shares issued" order.

### 7.2 `redeem(owner, shares, receiver)`

```
1. owner.require_auth()
2. require shares > 0                                  else InvalidAmount
3. bal = Shares(owner); require shares ≤ bal           else InsufficientShares
4. assets = floor(shares × A / S)
5. require assets > 0                                  else ZeroAssetsRedeemed
6. require assets ≤ A                                  else InsufficientAssets   (defensive)
7. Shares(owner) -= shares (remove if 0); S -= shares; A -= assets    // effects
8. token.transfer(vault, receiver, assets)                            // interaction
9. bump TTLs; emit Withdraw { owner, receiver, assets, shares }
10. return assets
```

### 7.3 `withdraw(owner, assets, receiver)`

```
1. owner.require_auth()
2. require assets > 0                                  else InvalidAmount
3. require assets ≤ A                                  else InsufficientAssets
4. shares = ceil(assets × S / A)
5. require shares ≤ Shares(owner)                      else InsufficientShares
6–9. same as redeem steps 7–9
10. return shares
```

### 7.4 Failure guarantees

| Failure point | Effect |
|---|---|
| Auth missing or invalid | Host aborts. No state change. |
| Validation `Err` | Invocation reverts. No state change. |
| Token transfer fails (no balance, no trustline, frozen) | Host traps. All prior writes in the tx, including share changes, are rolled back. |
| Overflow | `Err(Overflow)`. Reverted. |

So it is impossible to end up with **shares without deposited assets** or **burned shares without a payout**.

---

## 8. Invariants

These are checked in tests after every operation (`test/invariants.rs`):

| # | Invariant |
|---|---|
| I1 | `Σ shares_of(u)` over all users `== total_shares` |
| I2 | `total_assets ≤ usdc.balance(vault)` (equality unless someone donated directly) |
| I3 | `total_shares == 0 ⇔ total_assets == 0` |
| I4 | For each successful deposit/withdraw: `Δ total_assets == Δ usdc.balance(vault)` |
| I5 | Price `A/S` never decreases because of an operation's rounding |
| I6 | A failed call leaves `(A, S, all Shares)` identical to before |
| I7 | No balance is ever negative |

**Donations:** USDC sent directly to the contract (not through `deposit`) is not added to `TotalAssets`. It is stranded in the MVP. This is intentional: it keeps share pricing free of manipulation. A future admin `skim` could recover it.

---

## 9. Events

Emitted with `#[contractevent]` (soroban-sdk ≥ 23) or `env.events().publish` on older SDKs.

| Event | Topics | Data |
|---|---|---|
| `deposit` | `("deposit", from)` | `{ assets: i128, shares: i128, total_assets: i128, total_shares: i128 }` |
| `withdraw` | `("withdraw", owner, receiver)` | `{ assets: i128, shares: i128, total_assets: i128, total_shares: i128 }` |

Including the post-operation totals lets the explorer or an indexer check accounting from events alone.

---

## 10. Test plan

Tests use `soroban_sdk::testutils`. A real Stellar Asset Contract is registered with `env.register_stellar_asset_contract_v2(issuer)` and test users are minted USDC through `StellarAssetClient`.

**Auth testing:** happy-path tests use `env.mock_all_auths()` and then assert `env.auths()` contains exactly the expected `(address, invocation)` pairs. Negative auth tests use `env.mock_auths(&[...])` with the **wrong** signer, or none, and assert that `try_redeem` / `try_withdraw` fails.

| File | Test | Requirement covered |
|---|---|---|
| `deposit.rs` | `constructor_stores_config` | Asset, admin, decimals stored; totals start at 0 |
| | `initial_deposit_mints_1_to_1` | Initial deposit into empty vault |
| | `same_user_second_deposit_accumulates` | Subsequent deposits by same user |
| | `three_users_deposit_proportional_shares` | Multiple users; allocation with existing A/S |
| | `preview_deposit_matches_actual` | Preview equals executed result |
| | `zero_and_negative_deposit_rejected` | Invalid/zero deposits; state unchanged |
| | `deposit_exceeding_balance_reverts_without_minting` | No shares for deposits that didn't arrive |
| | `deposit_from_user_without_usdc_reverts` | Same, empty wallet |
| | `donation_does_not_change_share_price` | Inflation-attack resistance (internal accounting) |
| `withdraw.rs` | `partial_redeem_pays_proportional_assets` | Partial withdrawal |
| | `full_redeem_empties_position_and_vault` | Full redemption; vault returns to 0/0 and is reusable |
| | `multi_user_lifecycle_matches_docs_example` | §5.4 worked example end to end |
| | `redeem_more_than_owned_rejected` | Over-redeem → `InsufficientShares`; state unchanged |
| | `redeem_with_no_shares_rejected` | Redeem with zero balance |
| | `withdraw_more_than_vault_assets_rejected` | → `InsufficientAssets` |
| | `zero_and_negative_withdrawals_rejected` | Invalid amounts on both paths |
| | `withdraw_exact_assets_burns_shares` | Withdraw-by-amount path |
| | `redeem_to_different_receiver` | Payout to the authorized recipient |
| | `receiver_cannot_be_vault` | → `InvalidReceiver` |
| `auth.rs` | `deposit_records_expected_auth_tree` | One signature covers deposit + nested transfer |
| | `redeem_requires_only_owner_auth` | Owner signs; vault authorizes its own payout |
| | `deposit_without_signature_rejected` | No auth → rejected, state unchanged |
| | `deposit_signed_by_someone_else_rejected` | Can't pull another user's USDC (with positive control: same signature from Alice succeeds) |
| | `non_owner_cannot_redeem` | Unauthorized withdrawal rejected as a host auth error; state unchanged; positive control |
| | `non_owner_cannot_withdraw` | Same, withdraw path |
| | `owner_signature_cannot_be_redirected_to_other_receiver` | Receiver is bound by the signature |
| | `signature_cannot_be_reused_for_larger_amount` | Amount is bound by the signature |
| | `constructor_cannot_be_called_again` | No re-initialization; admin/asset unchanged |
| `events.rs` | `deposit_emits_event` / `redeem_emits_withdraw_event` | Event schema |
| | `failed_call_emits_no_vault_event` | Rejected ops emit nothing |
| `rounding.rs` | `deposit_rounds_down` / `redeem_rounds_down` / `withdraw_rounds_up` | Rounding policy (§5.5, pure `math.rs`) |
| | `tiny_deposit_zero_shares_rejected` / `dust_redeem_rejected` | Dust edge cases |
| | `full_redeem_is_exact` / `initial_deposit_is_one_to_one` | Exactness at the boundaries |
| | `inconsistent_state_detected` / `overflow_returns_error` / `mul_div_ceil_edges` | Defensive checks, checked arithmetic |
| | `prop_rounding_never_favors_user` | 20,000 random (A, S, a, s) cases: value out ≤ value in, and results are true floor/ceil |
| | `one_base_unit_deposit_and_redeem` / `fractional_usdc_amounts_are_exact` | 7-decimal precision on-chain |
| `invariants.rs` | `random_sequence_preserves_invariants` | 400 random valid/invalid ops over 4 users: I1–I4, I6, I7 and value conservation after every step |
| | `everyone_exits_and_vault_is_empty` | All users exit; everyone gets back exactly what they put in |

Negative auth tests assert the failure is a host auth error (not a `VaultError`) and are paired with an otherwise-identical call signed by the real owner, so they fail only because of the signer. Mutation-checked: removing `owner.require_auth()` fails 5 tests; flipping deposit rounding to ceil fails 3.

Run with `cargo test -p stellar-vault`. Latest output: [`TEST_RESULTS.md`](./TEST_RESULTS.md).

---

## 11. Build and deploy

```bash
# build (stellar CLI picks the wasm32v1-none target)
stellar contract build

# USDC Stellar Asset Contract ID on Testnet
USDC=$(stellar contract id asset \
  --asset USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  --network testnet)

# deploy + construct atomically
stellar contract deploy \
  --wasm target/wasm32v1-none/release/stellar_vault.wasm \
  --source deployer --network testnet \
  -- --admin $(stellar keys address deployer) --asset $USDC

# smoke test
stellar contract invoke --id $VAULT --network testnet -- asset
stellar contract invoke --id $VAULT --network testnet -- total_assets
```

---

## 12. Future extensions (not in the MVP)

- Shares as a transferable SEP-41 token
- Yield strategies (this is where the non-1:1 math in §5.5 becomes live)
- Admin `pause` and `skim` for donated funds
- Upgradeability via `update_current_contract_wasm` behind admin auth and a timelock
- Deposit caps and minimum deposit
