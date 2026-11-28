/**
 * Thin layer over Stellar RPC for the vault.
 * - Reads run as free simulations (never signed, never submitted).
 * - Writes are built, simulated (which also catches contract errors before
 *   the wallet opens), assembled, signed by the wallet, sent and polled.
 */
import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Operation,
  Transaction,
  TransactionBuilder,
  humanizeEvents,
  nativeToScVal,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import * as rpc from "@stellar/stellar-sdk/rpc";
import {
  DEPLOY_LEDGER,
  HORIZON_URL,
  NETWORK_PASSPHRASE,
  READ_SOURCE,
  RPC_URL,
  USDC_CODE,
  USDC_ID,
  USDC_ISSUER,
  VAULT_ID,
} from "../config";
import { parseAmount } from "./amount";

export const server = new rpc.Server(RPC_URL);

const addr = (a: string) => new Address(a).toScVal();
const i128 = (v: bigint) => nativeToScVal(v, { type: "i128" });

/** A simulation or submission failure. `raw` keeps the host's message for "Copy error details". */
export class ChainError extends Error {
  constructor(public raw: string, public hash?: string) {
    super(raw);
    this.name = "ChainError";
  }
}

function invokeTx(source: Account, contractId: string, method: string, args: xdr.ScVal[]) {
  return new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(120)
    .build();
}

// ---------------------------------------------------------------- reads

export async function read<T>(contractId: string, method: string, args: xdr.ScVal[] = [], source = READ_SOURCE): Promise<T> {
  const sim = await server.simulateTransaction(invokeTx(new Account(source, "0"), contractId, method, args));
  if (rpc.Api.isSimulationError(sim)) throw new ChainError(sim.error);
  if (!sim.result) throw new ChainError("Simulation returned no result");
  return scValToNative(sim.result.retval) as T;
}

export interface VaultTotals {
  totalAssets: bigint;
  totalShares: bigint;
  /** Actual USDC held by the vault contract, read from the token contract. */
  tokenBalance: bigint;
  ledger: number;
}

export async function readTotals(): Promise<VaultTotals> {
  const [totalAssets, totalShares, tokenBalance, latest] = await Promise.all([
    read<bigint>(VAULT_ID, "total_assets"),
    read<bigint>(VAULT_ID, "total_shares"),
    read<bigint>(USDC_ID, "balance", [addr(VAULT_ID)]),
    server.getLatestLedger(),
  ]);
  return { totalAssets, totalShares, tokenBalance, ledger: latest.sequence };
}

export const readShares = (holder: string) => read<bigint>(VAULT_ID, "shares_of", [addr(holder)]);
export const previewDeposit = (assets: bigint) => read<bigint>(VAULT_ID, "preview_deposit", [i128(assets)]);
export const previewRedeem = (shares: bigint) => read<bigint>(VAULT_ID, "preview_redeem", [i128(shares)]);
export const previewWithdraw = (assets: bigint) => read<bigint>(VAULT_ID, "preview_withdraw", [i128(assets)]);

export interface AccountInfo {
  exists: boolean;
  xlm: bigint;
  hasTrustline: boolean;
  usdc: bigint;
}

/** Classic account state (XLM, USDC trustline and balance) from Horizon. */
export async function readAccount(address: string): Promise<AccountInfo> {
  const res = await fetch(`${HORIZON_URL}/accounts/${address}`);
  if (res.status === 404) return { exists: false, xlm: 0n, hasTrustline: false, usdc: 0n };
  if (!res.ok) throw new ChainError(`Horizon ${res.status}`);
  const body = (await res.json()) as { balances: Array<{ asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }> };
  const amt = (s: string) => {
    const p = parseAmount(s);
    return p.ok ? p.value : 0n;
  };
  const native = body.balances.find((b) => b.asset_type === "native");
  const usdc = body.balances.find((b) => b.asset_code === USDC_CODE && b.asset_issuer === USDC_ISSUER);
  return { exists: true, xlm: native ? amt(native.balance) : 0n, hasTrustline: !!usdc, usdc: usdc ? amt(usdc.balance) : 0n };
}

// ---------------------------------------------------------------- events (the vault ledger)

export interface VaultEvent {
  id: string;
  kind: "deposit" | "withdraw";
  owner: string;
  receiver?: string;
  assets: bigint;
  shares: bigint;
  totalAssets: bigint;
  totalShares: bigint;
  ledger: number;
  time: string;
  hash: string;
}

type EventData = { assets: bigint; shares: bigint; total_assets: bigint; total_shares: bigint };

function parseEvent(e: rpc.Api.EventResponse): VaultEvent | null {
  const name = scValToNative(e.topic[0]) as string;
  if (name !== "deposit" && name !== "withdraw") return null;
  const data = scValToNative(e.value) as EventData;
  return {
    id: e.id,
    kind: name,
    owner: scValToNative(e.topic[1]) as string,
    receiver: e.topic[2] ? (scValToNative(e.topic[2]) as string) : undefined,
    assets: BigInt(data.assets),
    shares: BigInt(data.shares),
    totalAssets: BigInt(data.total_assets),
    totalShares: BigInt(data.total_shares),
    ledger: e.ledger,
    time: e.ledgerClosedAt,
    hash: e.txHash,
  };
}

/** Every deposit and withdrawal since deployment (within RPC retention), newest first. */
export async function readEvents(): Promise<VaultEvent[]> {
  const latest = await server.getLatestLedger();
  const filters: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [VAULT_ID] }];
  const out: VaultEvent[] = [];
  let start = DEPLOY_LEDGER;
  let res: rpc.Api.GetEventsResponse;
  try {
    res = await server.getEvents({ startLedger: start, filters, limit: 200 });
  } catch {
    // Deploy ledger fell out of the RPC retention window; read what is still available.
    start = Math.max(DEPLOY_LEDGER, latest.sequence - 17_280 * 6);
    res = await server.getEvents({ startLedger: start, filters, limit: 200 });
  }
  for (let page = 0; page < 25; page++) {
    for (const e of res.events) {
      const v = parseEvent(e);
      if (v) out.push(v);
    }
    if (res.events.length < 200 || !res.cursor) break;
    res = await server.getEvents({ cursor: res.cursor, filters, limit: 200 });
  }
  return out.reverse();
}

// ---------------------------------------------------------------- writes

async function prepareInvoke(source: string, method: string, args: xdr.ScVal[]): Promise<Transaction> {
  const account = await server.getAccount(source);
  const tx = invokeTx(account, VAULT_ID, method, args);
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new ChainError(sim.error);
  return rpc.assembleTransaction(tx, sim).build();
}

export const prepareDeposit = (user: string, assets: bigint) => prepareInvoke(user, "deposit", [addr(user), i128(assets)]);
export const prepareRedeem = (user: string, shares: bigint) =>
  prepareInvoke(user, "redeem", [addr(user), i128(shares), addr(user)]);
export const prepareWithdraw = (user: string, assets: bigint) =>
  prepareInvoke(user, "withdraw", [addr(user), i128(assets), addr(user)]);
/** Security demo: the connected wallet tries to redeem someone else's shares. The network must refuse it. */
export const prepareForeignRedeem = (user: string, owner: string, shares: bigint) =>
  prepareInvoke(user, "redeem", [addr(owner), i128(shares), addr(user)]);

/** Classic change_trust so the wallet can hold Circle's USDC. */
export async function prepareTrustline(user: string): Promise<Transaction> {
  const account = await server.getAccount(user);
  return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(Operation.changeTrust({ asset: new Asset(USDC_CODE, USDC_ISSUER) }))
    .setTimeout(120)
    .build();
}

/** Free "what would happen" check used by the Security page; returns the host error text if refused. */
export async function simulateRedeem(user: string, shares: bigint): Promise<{ ok: true } | { ok: false; raw: string }> {
  const account = await server.getAccount(user);
  const sim = await server.simulateTransaction(invokeTx(account, VAULT_ID, "redeem", [addr(user), i128(shares), addr(user)]));
  return rpc.Api.isSimulationError(sim) ? { ok: false, raw: sim.error } : { ok: true };
}

export const txHash = (tx: Transaction) => Array.from(tx.hash(), (b) => b.toString(16).padStart(2, "0")).join("");

export async function submit(signedXdr: string): Promise<string> {
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE) as Transaction;
  const res = await server.sendTransaction(tx);
  if (res.status === "ERROR") throw new ChainError("The network rejected this transaction before running it.", res.hash);
  if (res.status === "TRY_AGAIN_LATER") throw new ChainError("The network is busy. Try again in a moment.", res.hash);
  return res.hash;
}

export interface Confirmed {
  status: "SUCCESS" | "FAILED";
  ledger?: number;
  time?: string;
  returnValue?: unknown;
  raw?: string;
}

/** Polls until the transaction is in a ledger. `onTick` reports seconds waited. */
export async function waitFor(hash: string, onTick?: (seconds: number) => void): Promise<Confirmed> {
  const started = Date.now();
  for (let i = 0; i < 60; i++) {
    const res = await server.getTransaction(hash);
    onTick?.(Math.round((Date.now() - started) / 1000));
    if (res.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return {
        status: "SUCCESS",
        ledger: res.ledger,
        time: new Date(res.createdAt * 1000).toISOString(),
        returnValue: res.returnValue ? scValToNative(res.returnValue) : undefined,
      };
    }
    if (res.status === rpc.Api.GetTransactionStatus.FAILED) {
      let diag = "";
      try {
        const json = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x));
        diag = humanizeEvents(res.diagnosticEventsXdr ?? [])
          .map((ev) => {
            const err = (ev.topics as unknown[]).find((t): t is { type: string; code: number } => typeof t === "object" && t !== null && "code" in t);
            const tag = err ? (err.type === "contract" ? `Error(Contract, #${err.code})` : `Error(${err.type[0].toUpperCase()}${err.type.slice(1)}, ${err.code})`) : "";
            return `${tag} ${json(ev.data)}`.trim();
          })
          .filter(Boolean)
          .join("\n");
      } catch {
        diag = "Refused by the network";
      }
      return { status: "FAILED", ledger: res.ledger, time: new Date(res.createdAt * 1000).toISOString(), raw: diag };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new ChainError("Still not confirmed after 90 s. Check the public record for the final result.", hash);
}

export async function fundWithFriendbot(address: string, friendbotUrl: string) {
  const res = await fetch(`${friendbotUrl}?addr=${encodeURIComponent(address)}`);
  if (!res.ok) throw new ChainError("Couldn't get test XLM right now. Try again in a minute.");
}
