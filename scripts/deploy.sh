#!/usr/bin/env bash
# Build, test and deploy the StellarVault contract to Stellar Testnet.
# Usage: ./scripts/deploy.sh [identity-alias]
set -euo pipefail

cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"

SOURCE="${1:-stellarvault-deployer}"
NETWORK="testnet"
USDC_ASSET="USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
WASM="target/wasm32v1-none/release/stellar_vault.wasm"

# 1. Identity (created and funded via friendbot if missing)
if ! stellar keys address "$SOURCE" >/dev/null 2>&1; then
  stellar keys generate "$SOURCE" --network "$NETWORK" --fund
fi
ADMIN="$(stellar keys address "$SOURCE")"

# 2. Test + build
cargo test -p stellar-vault
stellar contract build

# 3. Resolve USDC Stellar Asset Contract
USDC_ID="$(stellar contract id asset --asset "$USDC_ASSET" --network "$NETWORK")"

# 4. Upload + deploy (constructor runs atomically inside the deploy tx)
WASM_HASH="$(stellar contract upload --wasm "$WASM" --source "$SOURCE" --network "$NETWORK")"
VAULT_ID="$(stellar contract deploy --wasm-hash "$WASM_HASH" \
  --source "$SOURCE" --network "$NETWORK" --alias stellar-vault \
  -- --admin "$ADMIN" --asset "$USDC_ID")"

# 5. Smoke test
echo "asset:    $(stellar contract invoke --id "$VAULT_ID" --source "$SOURCE" --network "$NETWORK" --send=no -- asset)"
echo "decimals: $(stellar contract invoke --id "$VAULT_ID" --source "$SOURCE" --network "$NETWORK" --send=no -- decimals)"

cat <<EOF

Deployed StellarVault
  Vault contract : $VAULT_ID
  USDC contract  : $USDC_ID
  Admin          : $ADMIN
  WASM hash      : $WASM_HASH
  Explorer       : https://stellar.expert/explorer/testnet/contract/$VAULT_ID
EOF
