import { Suspense, lazy, useEffect, useState } from "react";
import { Mark } from "./components/Brand";

const Landing = lazy(() => import("./pages/Landing").then((m) => ({ default: m.Landing })));
const app = () => import("./pages/AppPages");
const PAGES = {
  vault: lazy(() => app().then((m) => ({ default: m.VaultPage }))),
  deposit: lazy(() => app().then((m) => ({ default: m.DepositPage }))),
  withdraw: lazy(() => app().then((m) => ({ default: m.WithdrawPage }))),
  ledger: lazy(() => app().then((m) => ({ default: m.LedgerPage }))),
  security: lazy(() => app().then((m) => ({ default: m.SecurityPage }))),
  docs: lazy(() => app().then((m) => ({ default: m.DocsPage }))),
} as const;

/** Tiny hash router: "#/vault" etc. Plain "#anchor" links scroll within the landing page. */
function useRoute() {
  const read = () => (location.hash.startsWith("#/") ? location.hash.slice(2).split(/[?#]/)[0] : null);
  const [route, setRoute] = useState<string>(read() ?? "");
  useEffect(() => {
    const onHash = () => {
      const r = read();
      if (r === null) return; // in-page anchor
      setRoute(r);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

function Boot() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }} role="status" aria-label="Loading">
      <Mark size={64} />
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const Page = route in PAGES ? PAGES[route as keyof typeof PAGES] : Landing;
  return (
    <Suspense fallback={<Boot />}>
      <Page />
    </Suspense>
  );
}
