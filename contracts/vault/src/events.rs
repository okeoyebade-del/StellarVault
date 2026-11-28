use soroban_sdk::{contractevent, Address};

/// Emitted on every successful deposit.
/// Topics: `["deposit", from]`. Data: map of the fields below.
/// The post-operation totals let indexers verify accounting from events alone.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deposit {
    #[topic]
    pub from: Address,
    pub assets: i128,
    pub shares: i128,
    pub total_assets: i128,
    pub total_shares: i128,
}

/// Emitted on every successful `redeem` or `withdraw`.
/// Topics: `["withdraw", owner, receiver]`. Data: map of the fields below.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdraw {
    #[topic]
    pub owner: Address,
    #[topic]
    pub receiver: Address,
    pub assets: i128,
    pub shares: i128,
    pub total_assets: i128,
    pub total_shares: i128,
}
