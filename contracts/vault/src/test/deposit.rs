use super::{Setup, USDC};
use crate::VaultError;

#[test]
fn constructor_stores_config() {
    let t = Setup::new();
    assert_eq!(t.vault.asset(), t.token.address);
    assert_eq!(t.vault.admin(), t.admin);
    assert_eq!(t.vault.decimals(), 7);
    assert_eq!(t.vault.total_assets(), 0);
    assert_eq!(t.vault.total_shares(), 0);
}

#[test]
fn initial_deposit_mints_1_to_1() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);

    let minted = t.vault.deposit(&alice, &(100 * USDC));

    assert_eq!(minted, 100 * USDC);
    assert_eq!(t.vault.shares_of(&alice), 100 * USDC);
    assert_eq!(t.vault.total_shares(), 100 * USDC);
    assert_eq!(t.vault.total_assets(), 100 * USDC);
    assert_eq!(t.token.balance(&alice), 0);
    assert_eq!(t.token.balance(&t.vault.address), 100 * USDC);
    assert_eq!(t.vault.assets_of(&alice), 100 * USDC);
    t.assert_invariants(&[&alice]);
}

#[test]
fn same_user_second_deposit_accumulates() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);

    t.vault.deposit(&alice, &(60 * USDC));
    let minted = t.vault.deposit(&alice, &(40 * USDC));

    assert_eq!(minted, 40 * USDC);
    assert_eq!(t.vault.shares_of(&alice), 100 * USDC);
    assert_eq!(t.vault.total_shares(), 100 * USDC);
    assert_eq!(t.vault.total_assets(), 100 * USDC);
    t.assert_invariants(&[&alice]);
}

#[test]
fn three_users_deposit_proportional_shares() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    let bob = t.user(50 * USDC);
    let carol = t.user(25 * USDC);

    // Worked example from docs §5.4.
    assert_eq!(t.vault.deposit(&alice, &(100 * USDC)), 1_000_000_000);
    // Expected from formula with existing A/S: floor(a * S / A).
    let (a, s) = (t.vault.total_assets(), t.vault.total_shares());
    let expected_bob = 50 * USDC * s / a;
    assert_eq!(t.vault.deposit(&bob, &(50 * USDC)), expected_bob);
    let (a, s) = (t.vault.total_assets(), t.vault.total_shares());
    let expected_carol = 25 * USDC * s / a;
    assert_eq!(t.vault.deposit(&carol, &(25 * USDC)), expected_carol);

    assert_eq!(t.vault.shares_of(&alice), 1_000_000_000);
    assert_eq!(t.vault.shares_of(&bob), 500_000_000);
    assert_eq!(t.vault.shares_of(&carol), 250_000_000);
    assert_eq!(t.vault.total_shares(), 1_750_000_000);
    assert_eq!(t.vault.total_assets(), 1_750_000_000);
    t.assert_invariants(&[&alice, &bob, &carol]);
}

#[test]
fn preview_deposit_matches_actual() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let bob = t.user(7 * USDC);
    t.vault.deposit(&alice, &(10 * USDC));

    let preview = t.vault.preview_deposit(&(7 * USDC));
    assert_eq!(t.vault.deposit(&bob, &(7 * USDC)), preview);
}

#[test]
fn zero_and_negative_deposit_rejected() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let before = t.snapshot(&[&alice]);

    assert_eq!(
        t.vault.try_deposit(&alice, &0),
        Err(Ok(VaultError::InvalidAmount))
    );
    assert_eq!(
        t.vault.try_deposit(&alice, &-5),
        Err(Ok(VaultError::InvalidAmount))
    );
    assert_eq!(
        t.vault.try_preview_deposit(&0),
        Err(Ok(VaultError::InvalidAmount))
    );
    assert_eq!(t.snapshot(&[&alice]), before);
}

#[test]
fn deposit_exceeding_balance_reverts_without_minting() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let before = t.snapshot(&[&alice]);

    // The token transfer traps inside the vault call; the whole invocation reverts.
    let res = t.vault.try_deposit(&alice, &(20 * USDC));
    assert!(res.is_err());

    assert_eq!(t.snapshot(&[&alice]), before);
    assert_eq!(t.vault.shares_of(&alice), 0);
}

#[test]
fn deposit_from_user_without_usdc_reverts() {
    let t = Setup::new();
    let nobody = t.user(0);
    assert!(t.vault.try_deposit(&nobody, &USDC).is_err());
    assert_eq!(t.vault.total_shares(), 0);
    assert_eq!(t.vault.total_assets(), 0);
}

#[test]
fn donation_does_not_change_share_price() {
    // Direct transfers to the vault are NOT counted in total_assets, which
    // neutralizes the first-depositor inflation attack.
    let t = Setup::new();
    let attacker = t.user(1_000 * USDC + 1);
    let victim = t.user(500 * USDC);

    t.vault.deposit(&attacker, &1); // 1 base unit -> 1 share
    t.token
        .transfer(&attacker, &t.vault.address, &(1_000 * USDC)); // "donation"

    assert_eq!(t.vault.total_assets(), 1);
    let minted = t.vault.deposit(&victim, &(500 * USDC));
    assert_eq!(minted, 500 * USDC, "victim must get full 1:1 shares");
    assert_eq!(t.vault.assets_of(&victim), 500 * USDC);
    t.assert_invariants(&[&attacker, &victim]);
}
