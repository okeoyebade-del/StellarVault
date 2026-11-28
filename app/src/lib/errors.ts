/** Turns wallet, RPC and contract errors into plain sentences. */
import { ChainError } from "./stellar";

export interface Explained {
  title: string;
  detail?: string;
  /** The person declined in their wallet: neutral, not an error. */
  cancelled?: boolean;
  raw: string;
  hash?: string;
}

const VAULT: Record<number, string> = {
  1: "Enter an amount greater than 0.",
  2: "That amount is too small to mint even one share unit.",
  3: "That's too few shares to pay out any USDC.",
  4: "You don't have that many shares.",
  5: "The vault doesn't hold that much USDC.",
  6: "That number is too large.",
  7: "The vault refused this to keep its books exact.",
  8: "USDC can't be sent to the vault itself.",
};

const TOKEN: Record<number, string> = {
  10: "Not enough USDC in your wallet.",
  13: "Turn on USDC in your wallet first.",
};

function rawText(e: unknown): string {
  if (e instanceof ChainError) return e.raw;
  if (e instanceof Error) return e.message;
  if (typeof e === "object" && e && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}

export function explain(e: unknown): Explained {
  const raw = rawText(e);
  const hash = e instanceof ChainError ? e.hash : undefined;

  if (/reject|declin|denied|cancel|closed the modal|user refused/i.test(raw)) {
    return { title: "Cancelled. Nothing was sent.", cancelled: true, raw };
  }
  const code = raw.match(/Error\(Contract, #(\d+)\)/);
  if (code) {
    const n = Number(code[1]);
    const isToken = raw.includes("CBIELTK6") || n >= 9;
    const msg = isToken ? TOKEN[n] : VAULT[n];
    if (msg) return { title: msg, detail: "Checked with the network first, so nothing was sent and no fee was paid.", raw, hash };
  }
  if (/Error\(Auth/.test(raw) || /failed account authentication/i.test(raw)) {
    return { title: "Only the owner can sign for these shares.", detail: "The network refused it and nothing moved.", raw, hash };
  }
  if (/Account not found|404/.test(raw)) {
    return { title: "This wallet isn't active yet.", detail: "Get free test XLM first, then try again.", raw, hash };
  }
  if (/fetch|network|timeout|ECONN|Failed to fetch/i.test(raw)) {
    return { title: "We couldn't reach the Stellar network.", detail: "Nothing was sent and your funds haven't moved. Try again in a moment.", raw, hash };
  }
  return { title: "Something went wrong.", detail: "Nothing changed. Copy the details below if you need help.", raw, hash };
}
