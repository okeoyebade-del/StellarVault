/** Network and contract configuration. Everything is overridable via VITE_* env vars. */
const env = import.meta.env;

export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const RPC_URL: string = env.VITE_RPC_URL ?? "https://soroban-testnet.stellar.org";
export const HORIZON_URL: string = env.VITE_HORIZON_URL ?? "https://horizon-testnet.stellar.org";

export const VAULT_ID: string =
  env.VITE_VAULT_CONTRACT_ID ?? "CAN6VQGT2E6J5GCSBNSPGZZC4HFAEYMI2MZQSJAIVDYLCC3X5ET24AR4";
export const USDC_ID: string =
  env.VITE_USDC_CONTRACT_ID ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
export const USDC_CODE = "USDC";
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const WASM_HASH = "42c7ef9e2f6b8b65482e9d10149fed1b2d22d83806c5a5dc9cdb6e8829e9ae3c";
export const DEPLOY_LEDGER = 5971573;
export const REPO_URL: string = env.VITE_REPO_URL ?? "https://github.com/okeoyebade-del/StellarVault";

/** Any funded account works as the source for read-only simulations. */
export const READ_SOURCE = "GDT4GPCO3IKKPSX6JLWC2H64CMYOSBTRFHF5BYBJOIICW5WKLKYTWODU";

export const FAUCET_URL = "https://faucet.circle.com";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const EXPLORER = "https://stellar.expert/explorer/testnet";
export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const contractUrl = (id: string) => `${EXPLORER}/contract/${id}`;
export const accountUrl = (id: string) => `${EXPLORER}/account/${id}`;

/** Known transactions from the documented Testnet run (docs/TESTNET_EVIDENCE.md). */
export const KNOWN_TX = {
  incident: "f82da0fe607bbf4c24522b891ea1b19f33c182584dde1f8a2b31d367092cf480",
  rejectedAuth: "c1f67bd0a18de38a2c6c85155cc4ddca3d8daa2e34c9215486e7039cbc75a49c",
  rejectedOver: "b7dcabbbf94c810c6659c63fb59ccf7e301046a92da77fcaff51a54900791f2a",
};

export const REFRESH_MS = 15_000;
