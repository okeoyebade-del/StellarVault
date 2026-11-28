import { useCallback, useRef, useState } from "react";
import type { Transaction } from "@stellar/stellar-sdk/base";
import { explain, type Explained } from "../lib/errors";
import { submit, txHash, waitFor, type Confirmed } from "../lib/stellar";
import { signWithWallet } from "../lib/wallet";

export type Phase = "idle" | "checking" | "signing" | "sending" | "confirmed" | "failed" | "cancelled";

export interface TxState {
  phase: Phase;
  hash?: string;
  waited: number;
  result?: Confirmed;
  error?: Explained;
}

/**
 * One state machine for every write:
 * checking (simulate) → signing (wallet) → sending (submit + poll) → confirmed | failed | cancelled.
 * Balances are never updated optimistically; callers refresh from chain after `confirmed`.
 */
export function useTx() {
  const [state, setState] = useState<TxState>({ phase: "idle", waited: 0 });
  const busy = useRef(false);

  const reset = useCallback(() => setState({ phase: "idle", waited: 0 }), []);

  const run = useCallback(async (address: string, prepare: () => Promise<Transaction>, onConfirmed?: (r: Confirmed, hash: string) => void | Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      setState({ phase: "checking", waited: 0 });
      const tx = await prepare();
      setState({ phase: "signing", waited: 0 });
      const signed = await signWithWallet(tx.toXDR(), address);
      const hash = txHash(tx);
      setState({ phase: "sending", hash, waited: 0 });
      await submit(signed);
      const result = await waitFor(hash, (s) => setState((p) => ({ ...p, waited: s })));
      if (result.status === "SUCCESS") {
        setState({ phase: "confirmed", hash, waited: 0, result });
        await onConfirmed?.(result, hash);
      } else {
        setState({ phase: "failed", hash, waited: 0, result, error: explain(result.raw ?? "Refused by the network") });
      }
    } catch (e) {
      const ex = explain(e);
      setState((p) => ({ phase: ex.cancelled ? "cancelled" : "failed", hash: p.hash ?? ex.hash, waited: 0, error: ex }));
    } finally {
      busy.current = false;
    }
  }, []);

  return { state, run, reset };
}
