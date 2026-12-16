import { Terminal } from "lucide-react";

export function DeploymentNotice() {
  return (
    <div className="rounded-xl border border-brass-line bg-brass-soft/60 p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brass/10 text-brass">
          <Terminal className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">
            Set NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS to connect your deployed contract
          </h3>
          <p className="mt-1 text-sm text-ink-muted">
            USDCMock, cUSDCMock, and the Zama Testnet relayer are already wired for BSC Testnet (chain 97).
            Deploy <code className="font-mono text-xs text-ink">SlipSealPayroll.sol</code> from{" "}
            <code className="font-mono text-xs text-ink">contracts/</code> and add the address to{" "}
            <code className="font-mono text-xs text-ink">frontend/.env.local</code>.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-brass-line/80 bg-surface px-3 py-2 font-mono text-xs text-ink">
            forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast
          </pre>
        </div>
      </div>
    </div>
  );
}
