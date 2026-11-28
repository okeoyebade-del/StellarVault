#![no_std]
//! # StellarVault
//!
//! A single-asset Soroban vault. Users deposit the configured asset (Testnet
//! USDC) and receive shares representing proportional ownership of the
//! vault's assets. Shares are redeemed to withdraw the underlying asset.
//!
//! Design notes (see `docs/SMART_CONTRACT_ARCHITECTURE.md`):
//! - Initialized once, atomically, by `__constructor` at deploy time.
//! - Total assets are tracked internally, so direct "donation" transfers
//!   cannot move the share price.
//! - All rounding favors the vault (see [`math`]).
//! - Only a share owner can burn their shares; payouts go to the receiver the
//!   owner signed for.
//! - Soroban invocations are atomic: any error reverts every state change,
//!   including token transfers.

mod errors;
mod events;
pub mod math;
mod storage;

#[cfg(test)]
mod test;

pub use errors::VaultError;
pub use events::{Deposit, Withdraw};

use soroban_sdk::{contract, contractimpl, token::TokenClient, Address, Env};

#[contract]
pub struct StellarVault;

#[contractimpl]
impl StellarVault {
    // ------------------------------------------------------------------
    // Lifecycle
    // ------------------------------------------------------------------

    /// Runs exactly once, inside the deploy transaction. There is no other
    /// initialization entrypoint, so the vault cannot be re-initialized or
    /// initialized by anyone other than the deployer.
    ///
    /// Calling `decimals()` on `asset` also verifies that it is a live token
    /// contract: deployment fails otherwise.
    pub fn __constructor(env: Env, admin: Address, asset: Address) {
        let decimals = TokenClient::new(&env, &asset).decimals();
        storage::write_config(&env, &admin, &asset, decimals);
        storage::extend_instance(&env);
    }

    // ------------------------------------------------------------------
    // State-changing entrypoints
    // ------------------------------------------------------------------

    /// Deposits `assets` base units from `from` and mints shares to `from`.
    /// Returns the number of shares minted.
    ///
    /// Requires `from`'s authorization; the same signature also authorizes
    /// the nested `asset.transfer(from -> vault, assets)`.
    pub fn deposit(env: Env, from: Address, assets: i128) -> Result<i128, VaultError> {
        from.require_auth();

        let total_assets = storage::read_total_assets(&env);
        let total_shares = storage::read_total_shares(&env);
        let shares = math::shares_for_deposit(assets, total_assets, total_shares)?;

        // Funds in first. If this transfer fails (insufficient balance, missing
        // trustline, bad auth), the host aborts and nothing below is persisted.
        let vault = env.current_contract_address();
        TokenClient::new(&env, &storage::read_asset(&env)).transfer(&from, &vault, &assets);

        let new_total_assets = total_assets
            .checked_add(assets)
            .ok_or(VaultError::Overflow)?;
        let new_total_shares = total_shares
            .checked_add(shares)
            .ok_or(VaultError::Overflow)?;
        let new_balance = storage::read_shares(&env, &from)
            .checked_add(shares)
            .ok_or(VaultError::Overflow)?;

        storage::write_shares(&env, &from, new_balance);
        storage::write_totals(&env, new_total_assets, new_total_shares);
        storage::extend_instance(&env);

        Deposit {
            from,
            assets,
            shares,
            total_assets: new_total_assets,
            total_shares: new_total_shares,
        }
        .publish(&env);

        Ok(shares)
    }

    /// Burns exactly `shares` from `owner` and pays the corresponding assets
    /// (rounded down) to `receiver`. Returns the assets paid out.
    ///
    /// Requires `owner`'s authorization.
    pub fn redeem(
        env: Env,
        owner: Address,
        shares: i128,
        receiver: Address,
    ) -> Result<i128, VaultError> {
        owner.require_auth();
        check_receiver(&env, &receiver)?;

        if shares <= 0 {
            return Err(VaultError::InvalidAmount);
        }
        let balance = storage::read_shares(&env, &owner);
        if shares > balance {
            return Err(VaultError::InsufficientShares);
        }

        let total_assets = storage::read_total_assets(&env);
        let total_shares = storage::read_total_shares(&env);
        let assets = math::assets_for_redeem(shares, total_assets, total_shares)?;

        burn_and_pay(
            &env,
            &owner,
            &receiver,
            balance,
            shares,
            assets,
            total_assets,
            total_shares,
        )?;
        Ok(assets)
    }

    /// Pays exactly `assets` to `receiver`, burning the required shares
    /// (rounded up) from `owner`. Returns the shares burned.
    ///
    /// Requires `owner`'s authorization.
    pub fn withdraw(
        env: Env,
        owner: Address,
        assets: i128,
        receiver: Address,
    ) -> Result<i128, VaultError> {
        owner.require_auth();
        check_receiver(&env, &receiver)?;

        let total_assets = storage::read_total_assets(&env);
        let total_shares = storage::read_total_shares(&env);
        let shares = math::shares_for_withdraw(assets, total_assets, total_shares)?;

        let balance = storage::read_shares(&env, &owner);
        if shares > balance {
            return Err(VaultError::InsufficientShares);
        }

        burn_and_pay(
            &env,
            &owner,
            &receiver,
            balance,
            shares,
            assets,
            total_assets,
            total_shares,
        )?;
        Ok(shares)
    }

    // ------------------------------------------------------------------
    // Views (call via simulation; free and unsigned)
    // ------------------------------------------------------------------

    /// The asset contract this vault accepts (USDC SAC).
    pub fn asset(env: Env) -> Address {
        storage::read_asset(&env)
    }

    /// Address recorded at deploy time. Has no privileged functions in the MVP.
    pub fn admin(env: Env) -> Address {
        storage::read_admin(&env)
    }

    /// Decimals of the asset; shares use the same decimals.
    pub fn decimals(env: Env) -> u32 {
        storage::read_decimals(&env)
    }

    /// Asset base units held on behalf of share holders.
    pub fn total_assets(env: Env) -> i128 {
        storage::read_total_assets(&env)
    }

    /// Outstanding shares.
    pub fn total_shares(env: Env) -> i128 {
        storage::read_total_shares(&env)
    }

    /// Share balance of `holder`.
    pub fn shares_of(env: Env, holder: Address) -> i128 {
        storage::read_shares(&env, &holder)
    }

    /// Current redeemable asset value of `holder`'s shares (rounded down).
    pub fn assets_of(env: Env, holder: Address) -> Result<i128, VaultError> {
        math::value_of_shares(
            storage::read_shares(&env, &holder),
            storage::read_total_assets(&env),
            storage::read_total_shares(&env),
        )
    }

    /// Shares a deposit of `assets` would mint right now.
    pub fn preview_deposit(env: Env, assets: i128) -> Result<i128, VaultError> {
        math::shares_for_deposit(
            assets,
            storage::read_total_assets(&env),
            storage::read_total_shares(&env),
        )
    }

    /// Assets that redeeming `shares` would pay out right now.
    pub fn preview_redeem(env: Env, shares: i128) -> Result<i128, VaultError> {
        math::assets_for_redeem(
            shares,
            storage::read_total_assets(&env),
            storage::read_total_shares(&env),
        )
    }

    /// Shares that withdrawing exactly `assets` would burn right now.
    pub fn preview_withdraw(env: Env, assets: i128) -> Result<i128, VaultError> {
        math::shares_for_withdraw(
            assets,
            storage::read_total_assets(&env),
            storage::read_total_shares(&env),
        )
    }
}

// ----------------------------------------------------------------------
// Internal helpers (not exported as contract functions)
// ----------------------------------------------------------------------

fn check_receiver(env: &Env, receiver: &Address) -> Result<(), VaultError> {
    if *receiver == env.current_contract_address() {
        return Err(VaultError::InvalidReceiver);
    }
    Ok(())
}

/// Shared tail of `redeem` and `withdraw`: effects first, then the transfer.
/// Caller has already checked auth, `shares <= balance` and computed `assets`.
#[allow(clippy::too_many_arguments)]
fn burn_and_pay(
    env: &Env,
    owner: &Address,
    receiver: &Address,
    balance: i128,
    shares: i128,
    assets: i128,
    total_assets: i128,
    total_shares: i128,
) -> Result<(), VaultError> {
    if assets > total_assets {
        return Err(VaultError::InsufficientAssets);
    }

    let new_balance = balance
        .checked_sub(shares)
        .ok_or(VaultError::Overflow)?;
    let new_total_shares = total_shares
        .checked_sub(shares)
        .ok_or(VaultError::Overflow)?;
    let new_total_assets = total_assets
        .checked_sub(assets)
        .ok_or(VaultError::Overflow)?;
    if new_balance < 0 || new_total_shares < 0 || new_total_assets < 0 {
        return Err(VaultError::InconsistentState);
    }
    // Never leave the vault with shares but no assets (or the reverse).
    math::check_state(new_total_assets, new_total_shares)?;

    // Effects.
    storage::write_shares(env, owner, new_balance);
    storage::write_totals(env, new_total_assets, new_total_shares);
    storage::extend_instance(env);

    // Interaction. The vault authorizes its own transfer as the direct invoker.
    // If it fails, the host aborts and the writes above are rolled back.
    TokenClient::new(env, &storage::read_asset(env)).transfer(
        &env.current_contract_address(),
        receiver,
        &assets,
    );

    Withdraw {
        owner: owner.clone(),
        receiver: receiver.clone(),
        assets,
        shares,
        total_assets: new_total_assets,
        total_shares: new_total_shares,
    }
    .publish(env);

    Ok(())
}
