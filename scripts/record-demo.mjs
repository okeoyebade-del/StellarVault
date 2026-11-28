// Records the StellarVault demo video against the local e2e dev server (real Testnet transactions).
//
// Usage:
//   cd app && npm run dev:e2e -- --port 5174        # needs app/.env.e2e.local with a throwaway Testnet key
//   cd scripts && npm i playwright-core && node record-demo.mjs
//   ffmpeg -i videos/*.webm -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart -an demo.mp4
//
// Uses your installed Google Chrome (channel "chrome").
import { chromium } from "playwright-core";

const BASE = "http://localhost:5174/";
const W = 1440, H = 900;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  recordVideo: { dir: "videos", size: { width: W, height: H } },
});
const page = await context.newPage();

async function caption(text) {
  await page.evaluate((t) => {
    let el = document.getElementById("__cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "__cap";
      Object.assign(el.style, {
        position: "fixed", left: "50%", bottom: "28px", transform: "translateX(-50%)", zIndex: 99999,
        padding: "12px 22px", background: "#121212", color: "#FFD43B", border: "3px solid #121212",
        borderRadius: "14px", boxShadow: "5px 5px 0 #FFD43B", font: "700 20px 'Instrument Sans Variable', system-ui, sans-serif",
        letterSpacing: "-0.01em", pointerEvents: "none", transition: "opacity .25s", maxWidth: "80vw", textAlign: "center",
      });
      document.body.appendChild(el);
    }
    el.style.opacity = "0";
    setTimeout(() => { el.textContent = t; el.style.opacity = "1"; }, 120);
  }, text);
  await sleep(300);
}

async function smoothScroll(px, steps = 24) {
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await sleep(28); }
}

// 1 · Landing
await page.goto(BASE);
await sleep(2500);
await caption("StellarVault · a USDC vault on Stellar where every number checks out");
await sleep(3500);
await page.mouse.move(1000, 400);
await smoothScroll(900); await sleep(1500);
await caption("Live vault data, read straight from the Soroban contract");
await smoothScroll(900); await sleep(2200);
await caption("Shares follow a published formula: s = ⌊ a × S ÷ A ⌋");
await smoothScroll(1000); await sleep(2500);
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await sleep(1500);

// 2 · Launch app + connect
await caption("Launch the app");
await page.getByRole("link", { name: "Launch app →" }).first().click();
await sleep(2500);
await caption("Connect a Stellar wallet (Testnet)");
await page.locator(".topbar").getByRole("button", { name: /Connect wallet/ }).click();
await page.getByText("Your position").first().waitFor({ timeout: 30000 });
await sleep(3500);

// 3 · Deposit
await caption("Deposit 0.25 USDC: preview shows shares before you sign");
const amt = page.locator("#amt-deposit");
await amt.click();
await page.keyboard.type("0.25", { delay: 160 });
await sleep(2200);
await caption("Checked with the network → approved → sent → confirmed");
await page.getByRole("button", { name: /^Deposit 0\.25 USDC/ }).click();
await page.locator(".receipt .stamp").first().waitFor({ state: "visible", timeout: 90000 });
await caption("A receipt prints from the contract's own event, then balances update");
await sleep(5500);

// 4 · Withdraw (hand back shares)
await caption("Withdraw: hand back 0.25 shares");
await page.locator(".sidebar").getByRole("link", { name: "Withdraw" }).click();
await sleep(1800);
await page.getByRole("button", { name: "Shares", exact: true }).click();
await page.locator("#amt-withdraw").click();
await page.keyboard.type("0.25", { delay: 160 });
await sleep(1800);
await page.getByRole("button", { name: /^Hand back 0\.25 shares/ }).click();
await page.locator(".receipt .stamp").first().waitFor({ state: "visible", timeout: 90000 });
await caption("0.25 USDC back in the wallet; shares burned; books still match");
await sleep(5500);

// 5 · Ledger
await caption("Ledger: every deposit and withdrawal, reconciled against the vault");
await page.locator(".sidebar").getByRole("link", { name: "Ledger" }).click();
await sleep(3000);
await smoothScroll(500); await sleep(2500);

// 6 · Security
await caption("Security: the contract refuses what it shouldn't allow");
await page.locator(".sidebar").getByRole("link", { name: "Security" }).click();
await sleep(3000);
await smoothScroll(380); await sleep(1200);
await caption("Ask for more shares than you own → refused before anything is sent");
await page.getByRole("button", { name: "Run the check" }).click();
await page.getByText("The contract said no").waitFor({ timeout: 30000 });
await sleep(2800);
await caption("Try to take another holder's shares → refused on-chain");
await page.getByRole("button", { name: "Send the attempt" }).click();
await page.getByText("Refused, as expected", { exact: false }).waitFor({ timeout: 90000 }); await page.locator(".stamp.no").last().waitFor({ state: "visible" });
await sleep(4500);
await caption("Every transaction is on the public Stellar record · github.com/okeoyebade-del/StellarVault");
await sleep(4500);

const video = page.video();
await context.close();
console.log("video:", await video.path());
await browser.close();
