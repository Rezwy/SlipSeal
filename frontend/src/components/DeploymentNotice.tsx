import { CipherSplitIcon } from "@/components/SlipSealIcons";

export function DeploymentNotice() {
  return (
    <div className="rounded-xl border-[1.5px] border-line-strong bg-elevated p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink">
          <CipherSplitIcon className="h-5 w-5" accentColor="#059669" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-ink">
            Connect deployed SlipSealPayroll address
          </h3>
          <p className="mt-1 text-sm text-ink-secondary">
            USDCMock, cUSDCMock, and the Zama Testnet relayer are already wired for BSC Testnet
            (Chain ID 97). Deploy{" "}
            <code className="font-mono text-[13px] font-semibold text-emerald-accent">
              SlipSealPayroll.sol
            </code>{" "}
            from <code className="font-mono text-[13px] font-semibold text-ink">contracts/</code>{" "}
            and set{" "}
            <code className="font-mono text-[13px] font-semibold text-ink">
              NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS
            </code>{" "}
            in{" "}
            <code className="font-mono text-[13px] font-semibold text-ink">
              frontend/.env.local
            </code>
            .
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line-strong bg-surface px-4 py-3 font-mono text-[13px] text-ink">
            forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast
          </pre>
        </div>
      </div>
    </div>
  );
}
