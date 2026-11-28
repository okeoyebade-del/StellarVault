//! Pure share-pricing math. No `Env`, no storage: every function here is a
//! deterministic function of its inputs so the rounding policy can be unit
//! tested against arbitrary vault states.
//!
//! Notation: `A` = total assets, `S` = total shares.
//!
//! | operation            | formula                 | rounding            |
//! |----------------------|-------------------------|---------------------|
//! | deposit, empty vault | `s = a`                 | exact               |
//! | deposit              | `s = floor(a * S / A)`  | down (vault favored)|
//! | redeem               | `a = floor(s * A / S)`  | down (vault favored)|
//! | withdraw             | `s = ceil(a * S / A)`   | up   (vault favored)|
//!
//! Every rounding direction keeps the remainder inside the vault, so the
//! per-share value `A / S` can never decrease because of rounding.

use crate::errors::VaultError;

/// `floor(x * y / d)` for non-negative `x`, `y` and positive `d`.
pub fn mul_div_floor(x: i128, y: i128, d: i128) -> Result<i128, VaultError> {
    if x < 0 || y < 0 || d <= 0 {
        return Err(VaultError::InconsistentState);
    }
    let p = x.checked_mul(y).ok_or(VaultError::Overflow)?;
    // All operands are non-negative, so truncating division == floor.
    Ok(p / d)
}

/// `ceil(x * y / d)` for non-negative `x`, `y` and positive `d`.
pub fn mul_div_ceil(x: i128, y: i128, d: i128) -> Result<i128, VaultError> {
    if x < 0 || y < 0 || d <= 0 {
        return Err(VaultError::InconsistentState);
    }
    let p = x.checked_mul(y).ok_or(VaultError::Overflow)?;
    let q = p / d;
    // A non-zero remainder implies d >= 2, so q <= i128::MAX / 2 and q + 1 cannot overflow.
    Ok(if p % d != 0 { q + 1 } else { q })
}

/// Totals must be non-negative and either both zero (empty vault) or both positive.
pub fn check_state(total_assets: i128, total_shares: i128) -> Result<(), VaultError> {
    let both_zero = total_assets == 0 && total_shares == 0;
    let both_positive = total_assets > 0 && total_shares > 0;
    if both_zero || both_positive {
        Ok(())
    } else {
        Err(VaultError::InconsistentState)
    }
}

/// Shares minted for depositing `assets`.
pub fn shares_for_deposit(
    assets: i128,
    total_assets: i128,
    total_shares: i128,
) -> Result<i128, VaultError> {
    if assets <= 0 {
        return Err(VaultError::InvalidAmount);
    }
    check_state(total_assets, total_shares)?;

    let shares = if total_shares == 0 {
        // Initial deposit: shares are minted 1:1 with asset base units.
        assets
    } else {
        mul_div_floor(assets, total_shares, total_assets)?
    };

    if shares == 0 {
        return Err(VaultError::ZeroSharesMinted);
    }
    Ok(shares)
}

/// Assets paid out for redeeming `shares`.
pub fn assets_for_redeem(
    shares: i128,
    total_assets: i128,
    total_shares: i128,
) -> Result<i128, VaultError> {
    if shares <= 0 {
        return Err(VaultError::InvalidAmount);
    }
    check_state(total_assets, total_shares)?;
    if shares > total_shares {
        return Err(VaultError::InsufficientShares);
    }

    let assets = mul_div_floor(shares, total_assets, total_shares)?;

    if assets == 0 {
        return Err(VaultError::ZeroAssetsRedeemed);
    }
    Ok(assets)
}

/// Shares that must be burned to withdraw exactly `assets`.
pub fn shares_for_withdraw(
    assets: i128,
    total_assets: i128,
    total_shares: i128,
) -> Result<i128, VaultError> {
    if assets <= 0 {
        return Err(VaultError::InvalidAmount);
    }
    check_state(total_assets, total_shares)?;
    if assets > total_assets {
        return Err(VaultError::InsufficientAssets);
    }

    // total_assets > 0 here (assets > 0 and assets <= total_assets), so the
    // division is safe; assets >= 1 and total_shares >= 1 make the result >= 1.
    mul_div_ceil(assets, total_shares, total_assets)
}

/// Current asset value of `shares` (floor). Returns 0 for an empty vault or
/// zero shares instead of an error, which is what a balance view wants.
pub fn value_of_shares(
    shares: i128,
    total_assets: i128,
    total_shares: i128,
) -> Result<i128, VaultError> {
    if shares < 0 {
        return Err(VaultError::InvalidAmount);
    }
    check_state(total_assets, total_shares)?;
    if shares == 0 || total_shares == 0 {
        return Ok(0);
    }
    mul_div_floor(shares, total_assets, total_shares)
}
