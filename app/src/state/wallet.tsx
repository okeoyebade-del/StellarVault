import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { NETWORK_PASSPHRASE } from "../config";
import { connectWallet, disconnectWallet, restoreWallet, walletNetworkPassphrase } from "../lib/wallet";

interface WalletState {
  address: string | null;
  /** True when the wallet reports a network other than Testnet. */
  wrongNetwork: boolean;
  connecting: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  error: string | null;
}

const Ctx = createContext<WalletState | null>(null);
const KEY = "sv:wallet-connected";

const store = {
  get: () => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  },
  set: (v: boolean) => {
    try {
      if (v) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [wrongNetwork, setWrongNetwork] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkNetwork = useCallback(async () => {
    const p = await walletNetworkPassphrase();
    setWrongNetwork(p !== null && p !== NETWORK_PASSPHRASE);
  }, []);

  useEffect(() => {
    if (!store.get()) return;
    restoreWallet().then((a) => {
      if (a) {
        setAddress(a);
        checkNetwork();
      }
    });
  }, [checkNetwork]);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const a = await connectWallet();
      setAddress(a);
      store.set(true);
      await checkNetwork();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
      if (!/closed|cancel|reject/i.test(msg)) setError("Couldn't connect that wallet. Try again or pick another.");
    } finally {
      setConnecting(false);
    }
  }, [checkNetwork]);

  const disconnect = useCallback(async () => {
    await disconnectWallet();
    store.set(false);
    setAddress(null);
    setWrongNetwork(false);
  }, []);

  return <Ctx.Provider value={{ address, wrongNetwork, connecting, connect, disconnect, error }}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}
