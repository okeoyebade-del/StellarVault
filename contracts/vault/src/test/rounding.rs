//! Rounding policy tests. The on-chain MVP price is always 1:1 (no yield),
//! so non-1:1 cases are exercised directly against the pure `math` module.

use super::{Setup, USDC};
use crate::math::*;
use crate::VaultError;

/// Small deterministic PRNG so property tests are reproducible.
pub struct XorShift(pub u64);
impl XorShift {
    pub fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
    /// Uniform-ish in [1, max].
    pub fn range(&mut self, max: i128) -> i128 {
        (self.next() as i128 % max) + 1
    }
}

// ---- docs §5.5 worked example: A = 1000, S = 3 ----

#[test]
fn deposit_rounds_down() {
    // fair value 1.5 shares -> 1
    assert_eq!(shares_for_deposit(500, 1_000, 3), Ok(1));
}

#[test]
fn tiny_deposit_zero_shares_rejected() {
    // fair value 0.3 shares -> 0 -> rejected rather than taking the deposit for nothing
    assert_eq!(
        shares_for_deposit(100, 1_000, 3),
        Err(VaultError::ZeroSharesMinted)
    );
}

#[test]
fn redeem_rounds_down() {
    // fair value 333.33 -> 333
    assert_eq!(assets_for_redeem(1, 1_000, 3), Ok(333));
}

#[test]
fn dust_redeem_rejected() {
    // A = 1, S = 3: one share is worth 0.33 units -> 0 -> rejected
    assert_eq!(
        assets_for_redeem(1, 1, 3),
        Err(VaultError::ZeroAssetsRedeemed)
    );
}

#[test]
fn withdraw_rounds_up() {
    // 334 * 3 / 1000 = 1.002 -> 2 shares
    assert_eq!(shares_for_withdraw(334, 1_000, 3), Ok(2));
    // exact division stays exact
    assert_eq!(shares_for_withdraw(1_000, 1_000, 3), Ok(3));
}

#[test]
fn full_redeem_is_exact() {
    assert_eq!(assets_for_redeem(3, 1_000, 3), Ok(1_000));
    assert_eq!(assets_for_redeem(7, 13, 7), Ok(13));
}

#[test]
fn initial_deposit_is_one_to_one() {
    assert_eq!(shares_for_deposit(1, 0, 0), Ok(1));
    assert_eq!(shares_for_deposit(123_456_789, 0, 0), Ok(123_456_789));
}

#[test]
fn inconsistent_state_detected() {
    assert_eq!(
        shares_for_deposit(10, 0, 5),
        Err(VaultError::InconsistentState)
    );
    assert_eq!(
        shares_for_deposit(10, 5, 0),
        Err(VaultError::InconsistentState)
    );
    assert_eq!(
        assets_for_redeem(1, -1, 1),
        Err(VaultError::InconsistentState)
    );
}

#[test]
fn overflow_returns_error() {
    assert_eq!(
        shares_for_deposit(i128::MAX, i128::MAX, i128::MAX),
        Err(VaultError::Overflow)
    );
    assert_eq!(mul_div_ceil(i128::MAX, 2, 3), Err(VaultError::Overflow));
    assert_eq!(mul_div_floor(i128::MAX, 1, 1), Ok(i128::MAX));
}

#[test]
fn mul_div_ceil_edges() {
    assert_eq!(mul_div_ceil(0, 5, 3), Ok(0));
    assert_eq!(mul_div_ceil(1, 1, 1), Ok(1));
    assert_eq!(mul_div_ceil(1, 1, 2), Ok(1));
    assert_eq!(mul_div_ceil(4, 1, 2), Ok(2));
    assert_eq!(mul_div_floor(1, 1, 2), Ok(0));
}

#[test]
fn prop_rounding_never_favors_user() {
    let mut rng = XorShift(0x5EED_CAFE_F00D_BEEF);
    for _ in 0..20_000 {
        // Totals up to 1e18 keep every cross product below i128::MAX.
        let ta = rng.range(1_000_000_000_000_000_000);
        let ts = rng.range(1_000_000_000_000_000_000);
        let a = rng.range(ta);
        let s = rng.range(ts);

        // deposit: value of shares received <= assets paid  (s' * A <= a * S)
        if let Ok(minted) = shares_for_deposit(a, ta, ts) {
            assert!(minted * ta <= a * ts, "deposit over-mints");
            assert!((minted + 1) * ta > a * ts, "deposit not floor");
        }
        // redeem: assets received <= value of shares burned  (a' * S <= s * A)
        if let Ok(out) = assets_for_redeem(s, ta, ts) {
            assert!(out * ts <= s * ta, "redeem over-pays");
            assert!((out + 1) * ts > s * ta, "redeem not floor");
        }
        // withdraw: value of shares burned >= assets received  (s' * A >= a * S)
        let burned = shares_for_withdraw(a, ta, ts).unwrap();
        assert!(burned * ta >= a * ts, "withdraw under-burns");
        assert!((burned - 1) * ta < a * ts, "withdraw not ceil");
    }
}

// ---- 7-decimal precision on-chain ----

#[test]
fn one_base_unit_deposit_and_redeem() {
    let t = Setup::new();
    let alice = t.user(1);
    assert_eq!(t.vault.deposit(&alice, &1), 1); // 0.0000001 USDC -> 1 share
    assert_eq!(t.vault.assets_of(&alice), 1);
    assert_eq!(t.vault.redeem(&alice, &1, &alice), 1);
    assert_eq!(t.token.balance(&alice), 1);
    assert_eq!(t.vault.total_assets(), 0);
    assert_eq!(t.vault.total_shares(), 0);
}

#[test]
fn fractional_usdc_amounts_are_exact() {
    let t = Setup::new();
    let alice = t.user(25 * USDC + 5_000_000); // 25.5 USDC
    let bob = t.user(1_234_567); // 0.1234567 USDC
    t.vault.deposit(&alice, &(25 * USDC + 5_000_000));
    t.vault.deposit(&bob, &1_234_567);
    assert_eq!(t.vault.shares_of(&bob), 1_234_567);
    assert_eq!(t.vault.redeem(&bob, &1_234_567, &bob), 1_234_567);
    t.assert_invariants(&[&alice, &bob]);
}
