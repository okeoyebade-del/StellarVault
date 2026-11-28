import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LazyMotion, MotionConfig } from "motion/react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/instrument-sans";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "./styles.css";
import App from "./App";
import { VaultProvider } from "./state/vault";
import { WalletProvider } from "./state/wallet";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LazyMotion features={() => import("./lib/motionFeatures").then((r) => r.default)} strict>
      <WalletProvider>
        <VaultProvider>
          <App />
        </VaultProvider>
      </WalletProvider>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
