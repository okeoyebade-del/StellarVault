use soroban_sdk::contracterror;

/// Every way a vault call can fail with a contract-level reason.
///
/// Returning any of these from an entrypoint reverts the whole invocation,
/// including any token transfer that already happened inside it.
///
/// Missing or wrong authorization is NOT represented here: `require_auth()`
/// fails at the host level and aborts the invocation before any of our code
/// can observe it.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    /// Amount (assets or shares) must be strictly positive.
    InvalidAmount = 1,
    /// Deposit is too small to mint at least one share at the current price.
    ZeroSharesMinted = 2,
    /// Redemption is too small to pay out at least one base unit of the asset.
    ZeroAssetsRedeemed = 3,
    /// Owner is trying to burn more shares than they hold.
    InsufficientShares = 4,
    /// Requested assets exceed what the vault holds for share holders.
    InsufficientAssets = 5,
    /// Checked arithmetic overflowed.
    Overflow = 6,
    /// Defensive: exactly one of total_assets / total_shares is zero, or a total is negative.
    InconsistentState = 7,
    /// Payout receiver may not be the vault itself (funds would be stranded).
    InvalidReceiver = 8,
}
