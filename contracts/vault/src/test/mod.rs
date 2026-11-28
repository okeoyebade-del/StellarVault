extern crate std;

mod auth;
mod deposit;
mod events;
mod invariants;
mod rounding;
mod withdraw;

use soroban_sdk::{
    testutils::Address as _,
    token::{StellarAssetClient, TokenClient},
    Address, Env,
};

use crate::{StellarVault, StellarVaultClient};

/// 1 USDC in base units (7 decimals).
pub const USDC: i128 = 10_000_000;

pub struct Setup<'a> {
    pub env: Env,
    pub vault: StellarVaultClient<'a>,
    pub token: TokenClient<'a>,
    pub token_admin: StellarAssetClient<'a>,
    pub admin: Address,
}

/// Snapshot of all accounting state, used to prove failed calls change nothing.
#[derive(Debug, PartialEq, Eq)]
pub struct Snapshot {
    pub total_assets: i128,
    pub total_shares: i128,
    pub vault_usdc: i128,
    pub holders: std::vec::Vec<(i128, i128)>, // (shares, usdc wallet balance)
}

impl<'a> Setup<'a> {
    /// Fresh env with a real Stellar Asset Contract standing in for USDC and a
    /// deployed vault. All auths are mocked; auth tests override this.
    pub fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();

        let admin = Address::generate(&env);
        let issuer = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(issuer);
        let token = TokenClient::new(&env, &sac.address());
        let token_admin = StellarAssetClient::new(&env, &sac.address());

        let vault_id = env.register(StellarVault, (&admin, &sac.address()));
        let vault = StellarVaultClient::new(&env, &vault_id);

        Setup {
            env,
            vault,
            token,
            token_admin,
            admin,
        }
    }

    /// New user funded with `usdc` base units.
    pub fn user(&self, usdc: i128) -> Address {
        let u = Address::generate(&self.env);
        if usdc > 0 {
            self.token_admin.mint(&u, &usdc);
        }
        u
    }

    pub fn snapshot(&self, holders: &[&Address]) -> Snapshot {
        Snapshot {
            total_assets: self.vault.total_assets(),
            total_shares: self.vault.total_shares(),
            vault_usdc: self.token.balance(&self.vault.address),
            holders: holders
                .iter()
                .map(|h| (self.vault.shares_of(h), self.token.balance(h)))
                .collect(),
        }
    }

    /// Core invariants: shares add up, the vault holds what it claims, and
    /// totals are both zero or both positive.
    pub fn assert_invariants(&self, holders: &[&Address]) {
        let a = self.vault.total_assets();
        let s = self.vault.total_shares();
        let sum: i128 = holders.iter().map(|h| self.vault.shares_of(h)).sum();
        assert_eq!(sum, s, "I1: sum of balances != total_shares");
        assert!(
            a <= self.token.balance(&self.vault.address),
            "I2: vault claims more assets than it holds"
        );
        assert_eq!(a == 0, s == 0, "I3: exactly one total is zero");
        assert!(a >= 0 && s >= 0, "I7: negative total");
    }
}
