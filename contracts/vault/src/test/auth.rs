extern crate std;

use soroban_sdk::{
    testutils::{AuthorizedFunction, AuthorizedInvocation, MockAuth, MockAuthInvoke},
    vec, Address, Error, IntoVal, Symbol,
};

use super::{Setup, USDC};

#[test]
fn deposit_records_expected_auth_tree() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let amount = 10 * USDC;

    t.vault.deposit(&alice, &amount);

    // One signature from Alice covers vault.deposit AND the nested token transfer.
    assert_eq!(
        t.env.auths(),
        std::vec![(
            alice.clone(),
            AuthorizedInvocation {
                function: AuthorizedFunction::Contract((
                    t.vault.address.clone(),
                    Symbol::new(&t.env, "deposit"),
                    (&alice, amount).into_val(&t.env),
                )),
                sub_invocations: std::vec![AuthorizedInvocation {
                    function: AuthorizedFunction::Contract((
                        t.token.address.clone(),
                        Symbol::new(&t.env, "transfer"),
                        (&alice, &t.vault.address, amount).into_val(&t.env),
                    )),
                    sub_invocations: std::vec![],
                }],
            }
        )]
    );
}

#[test]
fn redeem_requires_only_owner_auth() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let bob = t.user(0);
    t.vault.deposit(&alice, &(10 * USDC));

    t.vault.redeem(&alice, &(4 * USDC), &bob);

    // Owner signs redeem (receiver is part of the signed args). The payout
    // transfer is authorized by the vault itself, not by the user.
    assert_eq!(
        t.env.auths(),
        std::vec![(
            alice.clone(),
            AuthorizedInvocation {
                function: AuthorizedFunction::Contract((
                    t.vault.address.clone(),
                    Symbol::new(&t.env, "redeem"),
                    (&alice, 4 * USDC, &bob).into_val(&t.env),
                )),
                sub_invocations: std::vec![],
            }
        )]
    );
}

/// Asserts the call failed at the host auth layer, not with a VaultError.
fn assert_auth_failure<T: core::fmt::Debug, C: core::fmt::Debug>(
    res: Result<T, Result<C, soroban_sdk::InvokeError>>,
) {
    match res {
        Err(Err(_)) => {}
        other => panic!("expected host auth failure, got {other:?}"),
    }
}

/// Mocks exactly one signature: `signer` authorizing `vault.<fn_name>(args)`,
/// optionally with the nested USDC transfer authorized as well.
fn sign_as(t: &Setup, signer: &Address, fn_name: &str, args: soroban_sdk::Vec<soroban_sdk::Val>) {
    t.env.mock_auths(&[MockAuth {
        address: signer,
        invoke: &MockAuthInvoke {
            contract: &t.vault.address,
            fn_name,
            args,
            sub_invokes: &[],
        },
    }]);
}

fn sign_deposit_as(t: &Setup, signer: &Address, from: &Address, amount: i128) {
    t.env.mock_auths(&[MockAuth {
        address: signer,
        invoke: &MockAuthInvoke {
            contract: &t.vault.address,
            fn_name: "deposit",
            args: (from, amount).into_val(&t.env),
            sub_invokes: &[MockAuthInvoke {
                contract: &t.token.address,
                fn_name: "transfer",
                args: (from, &t.vault.address, amount).into_val(&t.env),
                sub_invokes: &[],
            }],
        },
    }]);
}

#[test]
fn deposit_without_signature_rejected() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let before = t.snapshot(&[&alice]);

    t.env.mock_auths(&[]); // nobody signs
    assert_auth_failure(t.vault.try_deposit(&alice, &(10 * USDC)));
    assert_eq!(t.snapshot(&[&alice]), before);
}

#[test]
fn deposit_signed_by_someone_else_rejected() {
    // Bob cannot pull Alice's USDC into the vault, even with a well-formed signature.
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let bob = t.user(0);
    let before = t.snapshot(&[&alice, &bob]);

    sign_deposit_as(&t, &bob, &alice, 10 * USDC);
    assert_auth_failure(t.vault.try_deposit(&alice, &(10 * USDC)));
    assert_eq!(t.snapshot(&[&alice, &bob]), before);

    // Positive control: the identical signature from Alice succeeds.
    sign_deposit_as(&t, &alice, &alice, 10 * USDC);
    assert_eq!(t.vault.deposit(&alice, &(10 * USDC)), 10 * USDC);
}

#[test]
fn non_owner_cannot_redeem() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    let bob = t.user(0);
    t.vault.deposit(&alice, &(100 * USDC));
    let before = t.snapshot(&[&alice, &bob]);

    // Bob signs a redeem of ALICE's shares to himself.
    let args = || (&alice, 100 * USDC, &bob).into_val(&t.env);
    sign_as(&t, &bob, "redeem", args());
    assert_auth_failure(t.vault.try_redeem(&alice, &(100 * USDC), &bob));
    assert_eq!(t.snapshot(&[&alice, &bob]), before);
    assert_eq!(t.token.balance(&bob), 0);

    // Positive control: same call signed by Alice succeeds.
    sign_as(&t, &alice, "redeem", args());
    assert_eq!(t.vault.redeem(&alice, &(100 * USDC), &bob), 100 * USDC);
}

#[test]
fn non_owner_cannot_withdraw() {
    let t = Setup::new();
    let alice = t.user(100 * USDC);
    let bob = t.user(0);
    t.vault.deposit(&alice, &(100 * USDC));
    let before = t.snapshot(&[&alice, &bob]);

    let args = || (&alice, 50 * USDC, &bob).into_val(&t.env);
    sign_as(&t, &bob, "withdraw", args());
    assert_auth_failure(t.vault.try_withdraw(&alice, &(50 * USDC), &bob));
    assert_eq!(t.snapshot(&[&alice, &bob]), before);

    // Positive control.
    sign_as(&t, &alice, "withdraw", args());
    assert_eq!(t.vault.withdraw(&alice, &(50 * USDC), &bob), 50 * USDC);
}

#[test]
fn owner_signature_cannot_be_redirected_to_other_receiver() {
    // Alice signed redeem(alice, 10, alice). Reusing it with receiver=bob fails,
    // because the receiver is part of the signed arguments.
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    let bob = t.user(0);
    t.vault.deposit(&alice, &(10 * USDC));
    let before = t.snapshot(&[&alice, &bob]);

    sign_as(&t, &alice, "redeem", (&alice, 10 * USDC, &alice).into_val(&t.env));
    assert_auth_failure(t.vault.try_redeem(&alice, &(10 * USDC), &bob));
    assert_eq!(t.snapshot(&[&alice, &bob]), before);
}

#[test]
fn signature_cannot_be_reused_for_larger_amount() {
    let t = Setup::new();
    let alice = t.user(10 * USDC);
    t.vault.deposit(&alice, &(10 * USDC));
    let before = t.snapshot(&[&alice]);

    sign_as(&t, &alice, "redeem", (&alice, USDC, &alice).into_val(&t.env));
    assert_auth_failure(t.vault.try_redeem(&alice, &(10 * USDC), &alice));
    assert_eq!(t.snapshot(&[&alice]), before);
}

#[test]
fn constructor_cannot_be_called_again() {
    let t = Setup::new();
    let attacker = t.user(0);
    let fake_asset = t.user(0);

    let res = t.env.try_invoke_contract::<(), Error>(
        &t.vault.address,
        &Symbol::new(&t.env, "__constructor"),
        vec![&t.env, attacker.into_val(&t.env), fake_asset.into_val(&t.env)],
    );
    assert!(res.is_err(), "re-initialization must be impossible");
    assert_eq!(t.vault.admin(), t.admin);
    assert_eq!(t.vault.asset(), t.token.address);
}
