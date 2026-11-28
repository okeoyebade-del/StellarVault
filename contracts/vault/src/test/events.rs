extern crate std;

use soroban_sdk::{testutils::Events as _, Event};

use super::{Setup, USDC};
use crate::{Deposit, Withdraw};

#[test]
fn deposit_emits_event() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);

    t.vault.deposit(&alice, &(10 * USDC));

    let expected = Deposit {
        from: alice.clone(),
        assets: 10 * USDC,
        shares: 10 * USDC,
        total_assets: 10 * USDC,
        total_shares: 10 * USDC,
    };
    assert_eq!(
        t.env.events().all().filter_by_contract(&t.vault.address),
        std::vec![expected.to_xdr(&t.env, &t.vault.address)]
    );
}

#[test]
fn redeem_emits_withdraw_event() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let bob = t.user(0);
    t.vault.deposit(&alice, &(10 * USDC));

    t.vault.redeem(&alice, &(3 * USDC), &bob);

    let expected = Withdraw {
        owner: alice.clone(),
        receiver: bob.clone(),
        assets: 3 * USDC,
        shares: 3 * USDC,
        total_assets: 7 * USDC,
        total_shares: 7 * USDC,
    };
    assert_eq!(
        t.env.events().all().filter_by_contract(&t.vault.address),
        std::vec![expected.to_xdr(&t.env, &t.vault.address)]
    );
}

#[test]
fn failed_call_emits_no_vault_event() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    t.vault.deposit(&alice, &(10 * USDC));

    let _ = t.vault.try_redeem(&alice, &(11 * USDC), &alice);

    assert_eq!(
        t.env.events().all().filter_by_contract(&t.vault.address),
        std::vec![]
    );
}
