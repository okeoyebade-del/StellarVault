# StellarVault: Testnet Deployment

## Current deployment

| Item | Value |
|---|---|
| Network | Stellar Testnet (`Test SDF Network ; September 2015`) |
| **Vault contract ID** | [`CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4`](https://stellar.expert/explorer/testnet/contract/CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4) |
| **USDC asset** | `USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` (Circle Testnet, home domain `centre.io`) |
| **USDC contract (SAC) ID** | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |
| Admin / deployer | `GDT4GPCO3IKKPSX6JLWC2H64CMYOSBTRFHF5BYBJOIICW5WKLKYTWODU` |
| WASM hash (sha256) | `42c7ef9e2f6b8b65482e9d10149fed1b2d22d83806c5a5dc9cdb6e8829e9ae3c` |
| SDK / CLI | soroban-sdk 30.0.0, stellar CLI 30.0.1 |
| Deployed | 2026-11-28 |

### Deployment transactions

| Step | Tx hash | Ledger | Time (UTC) |
|---|---|---|---|
| Upload WASM | [`0168aeb8…1e79`](https://stellar.expert/explorer/testnet/tx/0168aeb85d02217c56cfd6657f789d6666cfd543f53d21dac25b7bd7fe631e79) | 5971570 | 2026-11-28 15:58:14 |
| Deploy + constructor (`admin`, `asset`) | [`599e04ef…b361`](https://stellar.expert/explorer/testnet/tx/599e04ef9f8663c1bd0a6f62467b0fd4b0ecdd6a26b0687ddf7dc633ed0eb361) | 5971573 | 2026-11-28 15:58:29 |

Full hashes:
- Upload: `0168aeb85d02217c56cfd6657f789d6666cfd543f53d21dac25b7bd7fe631e79`
- Deploy: `599e04ef9f8663c1bd0a6f62467b0fd4b0ecdd6a26b0687ddf7dc633ed0eb361`

### Post-deploy smoke test

| Call | Result |
|---|---|
| `asset` | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` ✅ |
| `admin` | `GDT4GPCO3IKKPSX6JLWC2H64CMYOSBTRFHF5BYBJOIICW5WKLKYTWODU` ✅ |
| `decimals` | `7` ✅ (read from the live USDC contract by the constructor) |
| `total_assets` / `total_shares` | `0` / `0` ✅ |
| `deposit --assets 0` | rejected: `Error(Contract, #1)` = `InvalidAmount` ✅ |
| `redeem` with no shares | rejected: `Error(Contract, #4)` = `InsufficientShares` ✅ |

The rejections were caught at simulation, so no transaction was submitted.

### Pre-deploy checks performed

- USDC issuer account flags (Horizon): `auth_required: false`, `auth_revocable: true`, `auth_clawback_enabled: false`. Because auth isn't required, the vault contract can hold USDC balances without issuer approval.
- SAC ID derived with `stellar contract id asset --asset USDC:GBBD…LFLA5 --network testnet`.
- 46/46 contract tests passing ([TEST_RESULTS.md](./TEST_RESULTS.md)).

## Redeploying

Testnet is reset periodically. To redeploy from scratch:

```bash
export PATH="$HOME/.cargo/bin:$PATH"
./scripts/deploy.sh          # uses identity "stellarvault-deployer" by default
```

Then update the table above and `VITE_VAULT_CONTRACT_ID` in the app config.
