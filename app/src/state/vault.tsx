import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { REFRESH_MS } from "../config";
import { mulDivFloor } from "../lib/amount";
import type { AccountInfo, VaultEvent, VaultTotals } from "../lib/stellar";
import { useWallet } from "./wallet";

export interface Position {
  shares: bigint;
  /** Redeemable USDC at the current price (floor). */
  assets: bigint;
}

interface VaultData {
  totals: VaultTotals | null;
  events: VaultEvent[] | null;
  position: Position | null;
  account: AccountInfo | null;
  loading: boolean;
  stale: boolean;
  lastError: string | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<VaultData | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const { address } = useWallet();
  const [totals, setTotals] = useState<VaultTotals | null>(null);
  const [events, setEvents] = useState<VaultEvent[] | null>(null);
  const [shares, setShares] = useState<bigint | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const addrRef = useRef(address);
  addrRef.current = address;

  const refresh = useCallback(async () => {
    const a = addrRef.current;
    try {
      // The Stellar SDK is loaded after first paint, not in the entry bundle.
      const { readAccount, readEvents, readShares, readTotals } = await import("../lib/stellar");
      const [t, ev, sh, acct] = await Promise.all([
        readTotals(),
        readEvents(),
        a ? readShares(a) : Promise.resolve(null),
        a ? readAccount(a) : Promise.resolve(null),
      ]);
      if (addrRef.current !== a) return; // wallet changed mid-read
      setTotals(t);
      setEvents(ev);
      setShares(sh);
      setAccount(acct);
      setStale(false);
      setLastError(null);
    } catch (e) {
      setStale(true);
      setLastError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setShares(null);
    setAccount(null);
    refresh();
  }, [address, refresh]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const position: Position | null =
    shares === null || !totals ? null : { shares, assets: mulDivFloor(shares, totals.totalAssets, totals.totalShares) };

  return (
    <Ctx.Provider value={{ totals, events, position, account, loading, stale, lastError, refresh }}>{children}</Ctx.Provider>
  );
}

export function useVault() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useVault outside VaultProvider");
  return v;
}
