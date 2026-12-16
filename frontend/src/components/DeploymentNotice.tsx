import { Terminal } from "lucide-react";

export function DeploymentNotice() {
  return (
    <div className="rounded-xl border border-gold/25 bg-gold-tint p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gold/30 bg-canvas/60 text-gold">
          <Terminal className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-ink">
            Connect deployed SlipSealPayroll address
          </h3>
          <p className="mt-1 text-sm text-ink-secondary">
            USDCMock, cUSDCMock, and the Zama Testnet relayer are already wired for BSC Testnet
            (Chain ID 97). Deploy{" "}
            <code className="font-mono text-xs text-gold">SlipSealPayroll.sol</code> from{" "}
            <code className="font-mono text-xs text-ink">contracts/</code> and set{" "}
            <code className="font-mono text-xs text-ink">NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS</code>{" "}
            in <code className="font-mono text-xs text-ink">frontend/.env.local</code>.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-muted-surface px-3.5 py-2.5 font-mono text-xs text-ink-secondary">
            forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast
          </pre>
        </div>
      </div>
    </div>
  );
}
