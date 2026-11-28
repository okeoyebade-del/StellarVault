/**
 * Wallet access. The app never sees or stores secret keys: it receives the
 * public address and asks the wallet to sign.
 *
 * Stellar Wallets Kit is loaded lazily on first use (it is the largest
 * dependency), with only the main Stellar wallets.
 *
 * E2E mode: `npm run dev:e2e` reads VITE_E2E_SECRET from `.env.e2e.local`
 * (git-ignored) and signs with that throwaway Testnet key so the real UI can
 * be driven end to end. `import.meta.env.DEV` is false in production builds,
 * so this branch is removed there and the variable is never loaded.
 */
import { NETWORK_PASSPHRASE } from "../config";

const E2E_SECRET: string | undefined = import.meta.env.DEV ? import.meta.env.VITE_E2E_SECRET : undefined;
export const isE2E = !!E2E_SECRET;

type Kit = (typeof import("@creit.tech/stellar-wallets-kit/sdk"))["StellarWalletsKit"];
let kitPromise: Promise<Kit> | null = null;

function loadKit(): Promise<Kit> {
  kitPromise ??= (async () => {
    const [{ StellarWalletsKit }, { Networks }, varial, xbull, albedo, lobstr, hana, rabet] = await Promise.all([
      import("@creit.tech/stellar-wallets-kit/sdk"),
      import("@creit.tech/stellar-wallets-kit/types"),
      import("@creit.tech/stellar-wallets-kit/modules/varial"),
      import("@creit.tech/stellar-wallets-kit/modules/xbull"),
      import("@creit.tech/stellar-wallets-kit/modules/albedo"),
      import("@creit.tech/stellar-wallets-kit/modules/lobstr"),
      import("@creit.tech/stellar-wallets-kit/modules/hana"),
      import("@creit.tech/stellar-wallets-kit/modules/rabet"),
    ]);
    StellarWalletsKit.init({
      modules: [new varial.VarialModule(), new xbull.xBullModule(), new albedo.AlbedoModule(), new lobstr.LobstrModule(), new hana.HanaModule(), new rabet.RabetModule()],
      network: Networks.TESTNET,
      authModal: { showInstallLabel: true },
      theme: {
        background: "#FFFFFF",
        "background-secondary": "#F4F1FF",
        "foreground-strong": "#121212",
        foreground: "#121212",
        "foreground-secondary": "#4A4A55",
        primary: "#FFD43B",
        "primary-foreground": "#121212",
        transparent: "rgba(0,0,0,0)",
        lighter: "#FFFFFF",
        light: "#F4F1FF",
        "light-gray": "#CDBEFF",
        gray: "#4A4A55",
        danger: "#B42318",
        border: "#121212",
        shadow: "6px 6px 0 #121212",
        "border-radius": "14px",
        "font-family": "'Instrument Sans Variable', system-ui, sans-serif",
      },
    });
    return StellarWalletsKit;
  })();
  return kitPromise;
}

async function e2eKeypair() {
  const { Keypair } = await import("@stellar/stellar-sdk/base");
  return Keypair.fromSecret(E2E_SECRET!);
}

/** Warm the kit in the background (e.g. on hover of a Connect button). */
export function preloadWallet() {
  if (!E2E_SECRET) void loadKit();
}

export async function connectWallet(): Promise<string> {
  if (E2E_SECRET) return (await e2eKeypair()).publicKey();
  const kit = await loadKit();
  const { address } = await kit.authModal();
  return address;
}

/** Re-reads the address from a wallet the user already picked (no modal). */
export async function restoreWallet(): Promise<string | null> {
  if (E2E_SECRET) return (await e2eKeypair()).publicKey();
  try {
    const kit = await loadKit();
    const { address } = await kit.getAddress();
    return address || null;
  } catch {
    return null;
  }
}

export async function walletNetworkPassphrase(): Promise<string | null> {
  if (E2E_SECRET) return NETWORK_PASSPHRASE;
  try {
    const kit = await loadKit();
    return (await kit.getNetwork()).networkPassphrase;
  } catch {
    return null;
  }
}

export async function signWithWallet(txXdr: string, address: string): Promise<string> {
  if (E2E_SECRET) {
    const { TransactionBuilder } = await import("@stellar/stellar-sdk/base");
    const tx = TransactionBuilder.fromXDR(txXdr, NETWORK_PASSPHRASE);
    tx.sign(await e2eKeypair());
    return tx.toXDR();
  }
  const kit = await loadKit();
  const { signedTxXdr } = await kit.signTransaction(txXdr, { networkPassphrase: NETWORK_PASSPHRASE, address });
  return signedTxXdr;
}

export async function disconnectWallet() {
  if (E2E_SECRET || !kitPromise) return;
  try {
    await (await kitPromise).disconnect();
  } catch {
    /* already disconnected */
  }
}
