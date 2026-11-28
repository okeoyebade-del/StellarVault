export function Faq() {
  return (
    <div>
      <details className="faq" open><summary>Is this real money?</summary><p>No. It uses free test USDC from Circle's faucet, which has no monetary value.</p></details>
      <details className="faq"><summary>What is a vault share?</summary><p>Your receipt for what you put in. Each share is a fixed slice of the USDC the vault holds, and you can trade shares back for USDC any time.</p></details>
      <details className="faq"><summary>Why is one share always worth one USDC?</summary><p>The vault doesn't earn or charge anything, so the USDC it holds always equals the shares issued. Rounding only ever leaves dust in the vault, never takes it.</p></details>
      <details className="faq"><summary>Who can withdraw my shares?</summary><p>Only you. Every withdrawal needs your wallet's signature, and the contract refuses anyone else. See the Security page for a real refused attempt.</p></details>
      <details className="faq"><summary>Do you ever see my secret key?</summary><p>Never. Your wallet holds your keys and only shows you what to approve. StellarVault receives your public address and nothing else.</p></details>
    </div>
  );
}
