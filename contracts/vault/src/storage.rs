use soroban_sdk::{contracttype, Address, Env};

/// ~5s ledgers -> 17_280 ledgers per day.
pub(crate) const DAY_IN_LEDGERS: u32 = 17_280;

/// Instance storage (config + totals) is bumped to 30 days whenever it drops below 29.
pub(crate) const INSTANCE_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
pub(crate) const INSTANCE_THRESHOLD: u32 = INSTANCE_EXTEND_TO - DAY_IN_LEDGERS;

/// Per-user share balances are bumped to 60 days whenever they drop below 45.
pub(crate) const BALANCE_EXTEND_TO: u32 = 60 * DAY_IN_LEDGERS;
pub(crate) const BALANCE_THRESHOLD: u32 = 45 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    /// Address recorded at deploy time. Has no power over funds in the MVP.
    Admin,
    /// Asset contract (USDC Stellar Asset Contract).
    Asset,
    /// Decimals of the asset, cached at deploy. Shares use the same decimals.
    Decimals,
    /// Asset base units held on behalf of share holders (internal accounting).
    TotalAssets,
    /// Outstanding shares.
    TotalShares,
    /// Share balance of one holder (persistent storage).
    Shares(Address),
}

// ---------- instance ----------

pub(crate) fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_THRESHOLD, INSTANCE_EXTEND_TO);
}

pub(crate) fn write_config(env: &Env, admin: &Address, asset: &Address, decimals: u32) {
    let s = env.storage().instance();
    s.set(&DataKey::Admin, admin);
    s.set(&DataKey::Asset, asset);
    s.set(&DataKey::Decimals, &decimals);
    s.set(&DataKey::TotalAssets, &0i128);
    s.set(&DataKey::TotalShares, &0i128);
}

pub(crate) fn read_admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

pub(crate) fn read_asset(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Asset).unwrap()
}

pub(crate) fn read_decimals(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::Decimals).unwrap()
}

pub(crate) fn read_total_assets(env: &Env) -> i128 {
    env.storage()
        .instance()
        .get(&DataKey::TotalAssets)
        .unwrap_or(0)
}

pub(crate) fn read_total_shares(env: &Env) -> i128 {
    env.storage()
        .instance()
        .get(&DataKey::TotalShares)
        .unwrap_or(0)
}

pub(crate) fn write_totals(env: &Env, total_assets: i128, total_shares: i128) {
    let s = env.storage().instance();
    s.set(&DataKey::TotalAssets, &total_assets);
    s.set(&DataKey::TotalShares, &total_shares);
}

// ---------- persistent: share balances ----------

pub(crate) fn read_shares(env: &Env, holder: &Address) -> i128 {
    env.storage()
        .persistent()
        .get(&DataKey::Shares(holder.clone()))
        .unwrap_or(0)
}

/// Writes a holder's balance. A zero balance removes the entry entirely.
pub(crate) fn write_shares(env: &Env, holder: &Address, amount: i128) {
    let key = DataKey::Shares(holder.clone());
    let s = env.storage().persistent();
    if amount == 0 {
        s.remove(&key);
    } else {
        s.set(&key, &amount);
        s.extend_ttl(&key, BALANCE_THRESHOLD, BALANCE_EXTEND_TO);
    }
}
