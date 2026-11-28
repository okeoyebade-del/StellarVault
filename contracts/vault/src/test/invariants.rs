//! Randomized sequences of deposits, redeems and withdrawals (including
//! invalid ones) across several users. After every step:
//! - successful ops must keep invariants I1-I4 and I7,
//! - failed ops must leave every balance and total unchanged (I6),
//! - each user's (wallet USDC + redeemable value) is conserved at 1:1.

extern crate std;
use std::vec::Vec;

use soroban_sdk::Address;

use super::rounding::XorShift;
use super::{Setup, USDC};

const START: i128 = 1_000 * USDC;

#[test]
fn random_sequence_preserves_invariants() {
    let t = Setup::new();
    let users: Vec<Address> = (0..4).map(|_| t.user(START)).collect();
    let refs: Vec<&Address> = users.iter().collect();
    let mut rng = XorShift(0x000A_11CE_B0BC_A201);

    let mut successes = 0;
    let mut failures = 0;

    for step in 0..400 {
        let u = &users[(rng.next() % users.len() as u64) as usize];
        let other = &users[(rng.next() % users.len() as u64) as usize];
        let before = t.snapshot(&refs);
        let vault_usdc_before = t.token.balance(&t.vault.address);
        let ta_before = t.vault.total_assets();

        // Amounts deliberately sometimes exceed what the user has.
        let wallet = t.token.balance(u);
        let shares = t.vault.shares_of(u);
        let ok = match rng.next() % 4 {
            0 | 1 => {
                let amt = rng.range(wallet + 10 * USDC) - 1; // may be 0 or > wallet
                t.vault.try_deposit(u, &amt).is_ok()
            }
            2 => {
                let amt = rng.range(shares + 10 * USDC) - 1;
                t.vault.try_redeem(u, &amt, other).is_ok()
            }
            _ => {
                let amt = rng.range(shares + 10 * USDC) - 1;
                t.vault.try_withdraw(u, &amt, u).is_ok()
            }
        };

        if ok {
            successes += 1;
            t.assert_invariants(&refs);
            // I4: change in recorded assets == change in actual vault balance.
            assert_eq!(
                t.vault.total_assets() - ta_before,
                t.token.balance(&t.vault.address) - vault_usdc_before,
                "I4 violated at step {step}"
            );
        } else {
            failures += 1;
            assert_eq!(t.snapshot(&refs), before, "I6: failed op changed state at step {step}");
        }

        // With no yield the price is exactly 1:1, so the system conserves value.
        assert_eq!(t.vault.total_assets(), t.vault.total_shares());
        let wallets: i128 = users.iter().map(|x| t.token.balance(x)).sum();
        assert_eq!(wallets + t.vault.total_assets(), START * users.len() as i128);
    }

    assert!(successes > 50 && failures > 50, "sequence should mix outcomes");
}

#[test]
fn everyone_exits_and_vault_is_empty() {
    let t = Setup::new();
    let users: Vec<Address> = (0..3).map(|_| t.user(START)).collect();
    let refs: Vec<&Address> = users.iter().collect();

    for (i, u) in users.iter().enumerate() {
        t.vault.deposit(u, &((i as i128 + 1) * 100 * USDC + 3));
    }
    for u in &users {
        let s = t.vault.shares_of(u);
        t.vault.redeem(u, &s, u);
        t.assert_invariants(&refs);
    }

    assert_eq!(t.vault.total_assets(), 0);
    assert_eq!(t.vault.total_shares(), 0);
    assert_eq!(t.token.balance(&t.vault.address), 0);
    for u in &users {
        assert_eq!(t.token.balance(u), START);
    }
}
