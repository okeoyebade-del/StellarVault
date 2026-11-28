# Contract Test Results

Generated 2026-11-28 with `cargo test -p stellar-vault` (soroban-sdk 30.0.0, rustc 1.99.1 (58cf8f9c3 2026-10-13)).

```
running 46 tests
test test::auth::constructor_cannot_be_called_again ... ok
test test::auth::deposit_without_signature_rejected ... ok
test test::auth::deposit_records_expected_auth_tree ... ok
test test::auth::owner_signature_cannot_be_redirected_to_other_receiver ... ok
test test::auth::redeem_requires_only_owner_auth ... ok
test test::deposit::constructor_stores_config ... ok
test test::auth::deposit_signed_by_someone_else_rejected ... ok
test test::auth::non_owner_cannot_withdraw ... ok
test test::auth::non_owner_cannot_redeem ... ok
test test::auth::signature_cannot_be_reused_for_larger_amount ... ok
test test::deposit::deposit_from_user_without_usdc_reverts ... ok
test test::deposit::deposit_exceeding_balance_reverts_without_minting ... ok
test test::deposit::zero_and_negative_deposit_rejected ... ok
test test::deposit::initial_deposit_mints_1_to_1 ... ok
test test::deposit::donation_does_not_change_share_price ... ok
test test::events::failed_call_emits_no_vault_event ... ok
test test::rounding::deposit_rounds_down ... ok
test test::rounding::dust_redeem_rejected ... ok
test test::deposit::same_user_second_deposit_accumulates ... ok
test test::events::deposit_emits_event ... ok
test test::rounding::full_redeem_is_exact ... ok
test test::rounding::initial_deposit_is_one_to_one ... ok
test test::rounding::inconsistent_state_detected ... ok
test test::rounding::mul_div_ceil_edges ... ok
test test::rounding::overflow_returns_error ... ok
test test::deposit::preview_deposit_matches_actual ... ok
test test::rounding::redeem_rounds_down ... ok
test test::rounding::tiny_deposit_zero_shares_rejected ... ok
test test::rounding::withdraw_rounds_up ... ok
test test::rounding::prop_rounding_never_favors_user ... ok
test test::deposit::three_users_deposit_proportional_shares ... ok
test test::events::redeem_emits_withdraw_event ... ok
test test::rounding::one_base_unit_deposit_and_redeem ... ok
test test::rounding::fractional_usdc_amounts_are_exact ... ok
test test::withdraw::full_redeem_empties_position_and_vault ... ok
test test::withdraw::partial_redeem_pays_proportional_assets ... ok
test test::invariants::everyone_exits_and_vault_is_empty ... ok
test test::withdraw::receiver_cannot_be_vault ... ok
test test::withdraw::multi_user_lifecycle_matches_docs_example ... ok
test test::withdraw::redeem_with_no_shares_rejected ... ok
test test::withdraw::redeem_more_than_owned_rejected ... ok
test test::withdraw::withdraw_more_than_vault_assets_rejected ... ok
test test::withdraw::redeem_to_different_receiver ... ok
test test::withdraw::withdraw_exact_assets_burns_shares ... ok
test test::withdraw::zero_and_negative_withdrawals_rejected ... ok
test test::invariants::random_sequence_preserves_invariants ... ok
test result: ok. 46 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 7.86s
```
