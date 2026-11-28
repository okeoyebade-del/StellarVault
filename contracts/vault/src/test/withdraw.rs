use super::{Setup, USDC};
use crate::VaultError;

#[test]
fn partial_redeem_pays_proportional_assets() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    t.vault.deposit(&alice, &(100 * USDC));

    let paid = t.vault.redeem(&alice, &(40 * USDC), &alice);

    assert_eq!(paid, 40 * USDC);
    assert_eq!(t.vault.shares_of(&alice), 60 * USDC);
    assert_eq!(t.vault.total_shares(), 60 * USDC);
    assert_eq!(t.vault.total_assets(), 60 * USDC);
    assert_eq!(t.token.balance(&alice), 40 * USDC);
    assert_eq!(t.token.balance(&t.vault.address), 60 * USDC);
    t.assert_invariants(&[&alice]);
}

#[test]
fn full_redeem_empties_position_and_vault() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    t.vault.deposit(&alice, &(100 * USDC));

    let all = t.vault.shares_of(&alice);
    let paid = t.vault.redeem(&alice, &all, &alice);

    assert_eq!(paid, 100 * USDC);
    assert_eq!(t.vault.shares_of(&alice), 0);
    assert_eq!(t.vault.total_shares(), 0);
    assert_eq!(t.vault.total_assets(), 0);
    assert_eq!(t.token.balance(&alice), 100 * USDC);
    t.assert_invariants(&[&alice]);

    // Vault is reusable: next deposit uses the initial 1:1 rule again.
    assert_eq!(t.vault.deposit(&alice, &(5 * USDC)), 5 * USDC);
}

#[test]
fn multi_user_lifecycle_matches_docs_example() {
    // docs §5.4 steps 1-5
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    let bob = t.user(50 * USDC);
    let carol = t.user(25 * USDC);
    t.vault.deposit(&alice, &(100 * USDC));
    t.vault.deposit(&bob, &(50 * USDC));
    t.vault.deposit(&carol, &(25 * USDC));

    assert_eq!(t.vault.redeem(&alice, &400_000_000, &alice), 400_000_000);
    assert_eq!(t.vault.redeem(&bob, &500_000_000, &bob), 500_000_000);

    assert_eq!(t.vault.shares_of(&alice), 600_000_000);
    assert_eq!(t.vault.shares_of(&bob), 0);
    assert_eq!(t.vault.shares_of(&carol), 250_000_000);
    assert_eq!(t.vault.total_assets(), 850_000_000);
    assert_eq!(t.vault.total_shares(), 850_000_000);
    assert_eq!(t.token.balance(&bob), 50 * USDC);
    t.assert_invariants(&[&alice, &bob, &carol]);
}

#[test]
fn redeem_more_than_owned_rejected() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    let carol = t.user(10 * USDC);
    t.vault.deposit(&alice, &(100 * USDC));
    t.vault.deposit(&carol, &(10 * USDC));
    let before = t.snapshot(&[&alice, &carol]);

    // Carol owns 10 USDC of shares; the vault holds 110. She still can't take 11.
    assert_eq!(
        t.vault.try_redeem(&carol, &(11 * USDC), &carol),
        Err(Ok(VaultError::InsufficientShares))
    );
    assert_eq!(
        t.vault.try_withdraw(&carol, &(11 * USDC), &carol),
        Err(Ok(VaultError::InsufficientShares))
    );
    assert_eq!(t.snapshot(&[&alice, &carol]), before);
}

#[test]
fn redeem_with_no_shares_rejected() {
    let t = Setup::new();
    let alice = t.user(0);
    assert_eq!(
        t.vault.try_redeem(&alice, &1, &alice),
        Err(Ok(VaultError::InsufficientShares))
    );
}

#[test]
fn withdraw_more_than_vault_assets_rejected() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    t.vault.deposit(&alice, &(100 * USDC));
    let before = t.snapshot(&[&alice]);

    assert_eq!(
        t.vault.try_withdraw(&alice, &(100 * USDC + 1), &alice),
        Err(Ok(VaultError::InsufficientAssets))
    );
    assert_eq!(
        t.vault.try_preview_withdraw(&(100 * USDC + 1)),
        Err(Ok(VaultError::InsufficientAssets))
    );
    assert_eq!(t.snapshot(&[&alice]), before);
}

#[test]
fn zero_and_negative_withdrawals_rejected() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    t.vault.deposit(&alice, &(10 * USDC));
    let before = t.snapshot(&[&alice]);

    for bad in [0i128, -1] {
        assert_eq!(
            t.vault.try_redeem(&alice, &bad, &alice),
            Err(Ok(VaultError::InvalidAmount))
        );
        assert_eq!(
            t.vault.try_withdraw(&alice, &bad, &alice),
            Err(Ok(VaultError::InvalidAmount))
        );
    }
    assert_eq!(t.snapshot(&[&alice]), before);
}

#[test]
fn withdraw_exact_assets_burns_shares() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    t.vault.deposit(&alice, &(100 * USDC));

    let preview = t.vault.preview_withdraw(&(25 * USDC));
    let burned = t.vault.withdraw(&alice, &(25 * USDC), &alice);

    assert_eq!(burned, preview);
    assert_eq!(burned, 25 * USDC);
    assert_eq!(t.token.balance(&alice), 25 * USDC);
    assert_eq!(t.vault.shares_of(&alice), 75 * USDC);
    t.assert_invariants(&[&alice]);
}

#[test]
fn redeem_to_different_receiver() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    let friend = t.user(0);
    t.vault.deposit(&alice, &(100 * USDC));

    t.vault.redeem(&alice, &(30 * USDC), &friend);

    assert_eq!(t.token.balance(&friend), 30 * USDC);
    assert_eq!(t.token.balance(&alice), 0);
    assert_eq!(t.vault.shares_of(&alice), 70 * USDC);
    assert_eq!(t.vault.shares_of(&friend), 0);
}

#[test]
fn receiver_cannot_be_vault() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    t.vault.deposit(&alice, &(10 * USDC));
    let before = t.snapshot(&[&alice]);

    assert_eq!(
        t.vault.try_redeem(&alice, &USDC, &t.vault.address),
        Err(Ok(VaultError::InvalidReceiver))
    );
    assert_eq!(
        t.vault.try_withdraw(&alice, &USDC, &t.vault.address),
        Err(Ok(VaultError::InvalidReceiver))
    );
    assert_eq!(t.snapshot(&[&alice]), before);
}
