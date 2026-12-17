"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAccount, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { encodeAbiParameters, type Address } from "viem";
import { ArrowDownLeft, ArrowUpRight, Loader2, X } from "lucide-react";
import { ADDRESSES, BSC_TESTNET_CHAIN_ID } from "@/lib/contracts";
import { confidentialUsdcAbi } from "@/lib/abis/confidentialUsdc";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { formatUsdc, friendlyError, parseUsdc } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { cn } from "@/lib/utils";

interface VaultTransferModalProps {
  open: boolean;
  onClose: () => void;
  orgId: bigint | null;
  payrollAddress: Address;
  onSuccess?: () => void;
}

export function VaultTransferModal({
  open,
  onClose,
  orgId,
  payrollAddress,
  onSuccess,
}: VaultTransferModalProps) {
  const { address, isConnected, chainId } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const encrypt = useEncrypt();
  const { recordProof } = useSessionPrivacy();

  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [amountInput, setAmountInput] = useState("1000");
  const [busy, setBusy] = useState(false);
  const [stepNote, setStepNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;

  const { data: walletCusdcHandle, refetch: refetchWalletCusdc } = useReadContract({
    address: ADDRESSES.cusdcMock,
    abi: confidentialUsdcAbi,
    functionName: "confidentialBalanceOf",
    args: address ? [address] : undefined,
    query: { enabled: open && isConnected && Boolean(address) },
  });

  const handleClose = () => {
    if (busy) return;
    setError(null);
    setStepNote(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStepNote(null);

    if (!isConnected || !address) {
      setError("Connect the organization admin wallet first.");
      return;
    }
    if (wrongNetwork) {
      setError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
      return;
    }
    if (!orgId) {
      setError("Register or select an organization before transferring vault funds.");
      return;
    }

    const parsed = parseUsdc(amountInput);
    if (!parsed || parsed <= 0n) {
      setError("Enter a valid positive cUSDCMock amount (up to 6 decimals).");
      return;
    }

    setBusy(true);
    try {
      if (mode === "deposit") {
        // Proof must be bound to cUSDCMock because confidentialTransferAndCall calls FHE.fromExternal there.
        setStepNote("Encrypting deposit amount for cUSDCMock…");
        const encrypted = await encrypt.mutateAsync({
          values: [{ value: parsed, type: "euint64" }],
          contractAddress: ADDRESSES.cusdcMock,
          userAddress: address,
        });
        const orgData = encodeAbiParameters([{ type: "uint256" }], [orgId]);

        setStepNote("Confirm 1-tx confidentialTransferAndCall in wallet…");
        const txHash = await writeContractAsync({
          address: ADDRESSES.cusdcMock,
          abi: confidentialUsdcAbi,
          functionName: "confidentialTransferAndCall",
          args: [payrollAddress, encrypted.encryptedValues[0], encrypted.inputProof, orgData],
        });
        setStepNote("Waiting for BSC Testnet confirmation…");
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

        recordProof({
          action: `Deposit to Org #${orgId.toString()} Vault`,
          txHash,
          localPlaintext: `${formatUsdc(parsed)} cUSDC`,
          roleNote:
            "Transferred via ERC-7984 confidentialTransferAndCall. Explorer sees ciphertext handles only.",
        });
      } else {
        // Proof must be bound to SlipSealPayroll because withdrawConfidential calls FHE.fromExternal there.
        setStepNote("Encrypting withdrawal amount for SlipSealPayroll…");
        const encrypted = await encrypt.mutateAsync({
          values: [{ value: parsed, type: "euint64" }],
          contractAddress: payrollAddress,
          userAddress: address,
        });

        setStepNote("Confirm withdrawConfidential in wallet…");
        const txHash = await writeContractAsync({
          address: payrollAddress,
          abi: slipSealPayrollAbi,
          functionName: "withdrawConfidential",
          args: [orgId, encrypted.encryptedValues[0], encrypted.inputProof],
        });
        setStepNote("Waiting for BSC Testnet confirmation…");
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

        recordProof({
          action: `Withdraw from Org #${orgId.toString()} Vault`,
          txHash,
          localPlaintext: `${formatUsdc(parsed)} cUSDC`,
          roleNote:
            "Insufficient vault balance safely transfers 0 without reverting to prevent balance leakage.",
        });
      }

      await refetchWalletCusdc();
      onSuccess?.();
      setStepNote(null);
      onClose();
    } catch (err) {
      setError(friendlyError(err));
      setStepNote(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-xs"
        >
          <motion.div
            layout
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {mode === "deposit" ? "Deposit to Payroll Vault" : "Withdraw from Payroll Vault"}
                </h2>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {orgId ? `Organization #${orgId.toString()}` : "No organization selected"} · ERC-7984
                  confidential transfer
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-muted-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-line bg-elevated p-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode("deposit");
                  setError(null);
                }}
                className={cn(
                  "inline-flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                  mode === "deposit"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-accent" />
                <span>Deposit</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode("withdraw");
                  setError(null);
                }}
                className={cn(
                  "inline-flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                  mode === "withdraw"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                <ArrowUpRight className="h-3.5 w-3.5 text-ink-secondary" />
                <span>Withdraw</span>
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-elevated p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Your Wallet cUSDCMock Balance
              </p>
              <div className="mt-1.5">
                <SealedValue
                  handle={walletCusdcHandle as string | undefined}
                  contractAddress={ADDRESSES.cusdcMock}
                  size="sm"
                  inline
                  uninitializedLabel="Empty — Shield first"
                />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="vault-transfer-amount"
                  className="text-xs font-medium text-ink-secondary"
                >
                  Amount ({mode === "deposit" ? "into vault" : "back to admin wallet"})
                </label>
                <div className="mt-1.5 flex h-11 items-center rounded-lg border border-line bg-elevated px-3 focus-within:border-emerald-accent">
                  <input
                    id="vault-transfer-amount"
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    disabled={busy}
                    placeholder="1000"
                    className="w-full bg-transparent font-mono text-sm tabular-nums text-ink outline-none placeholder:text-ink-muted"
                  />
                  <span className="font-mono text-xs text-ink-muted">cUSDC</span>
                </div>
              </div>

              <p className="rounded-lg border border-line bg-elevated px-3 py-2.5 text-xs leading-relaxed text-ink-secondary">
                {mode === "deposit"
                  ? "Uses 1-transaction confidentialTransferAndCall with an input proof bound to cUSDCMock — no setOperator approval needed."
                  : "Overdraft requests transfer 0 cUSDC without reverting so your encrypted vault balance is never leaked."}
              </p>

              {stepNote && <p className="pending-badge rounded-lg px-3 py-2 text-xs">{stepNote}</p>}
              {error && <p className="danger-badge rounded-lg px-3 py-2 text-xs">{error}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={busy}
                  className="h-10 rounded-lg border border-line bg-surface px-4 text-xs font-medium text-ink hover:bg-muted-surface disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !orgId}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-cta px-4 text-xs font-semibold text-cta-text hover:bg-cta-hover disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {busy
                      ? "Processing…"
                      : mode === "deposit"
                        ? "Deposit Encrypted"
                        : "Withdraw Encrypted"}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
