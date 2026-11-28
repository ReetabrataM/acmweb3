import React, { useState } from "react";
import { ethers } from "ethers";
import {
  Activity,
  Shield,
  Lock,
  Unlock,
  PlusCircle,
  XCircle,
  CheckCircle2,
  KeyRound,
  UserCheck,
  Sparkles,
} from "lucide-react";
import CountdownRing from "./CountdownRing";
import { STATUS_META, shortAddress, formatDuration } from "../utils/web3";

const SEGMENT_COLORS = [
  "bg-cyan-400",
  "bg-emerald-400",
  "bg-violet-400",
  "bg-amber-400",
  "bg-rose-400",
];

export default function VaultCard({
  vault,
  chainTimestamp,
  currentAddress,
  personaMap,
  onAction,
  busyId,
}) {
  const [topUpAmount, setTopUpAmount] = useState("0.5");
  const [showTopUp, setShowTopUp] = useState(false);
  const [secretInput, setSecretInput] = useState("");

  const status = vault.status;
  const meta = STATUS_META[status] || STATUS_META[0];
  const hasSecretLock = vault.secretHash !== ethers.ZeroHash;

  const isOwner =
    currentAddress &&
    vault.owner.toLowerCase() === currentAddress.toLowerCase();
  const isGuardian =
    currentAddress &&
    vault.guardian !== ethers.ZeroAddress &&
    vault.guardian.toLowerCase() === currentAddress.toLowerCase();

  const myBeneficiary = vault.beneficiaries.find(
    (b) =>
      currentAddress && b.account.toLowerCase() === currentAddress.toLowerCase()
  );

  const heartbeatDeadline = Number(vault.lastCheckIn) + Number(vault.heartbeatInterval);
  const graceDeadline = heartbeatDeadline + Number(vault.gracePeriod);

  let remainingSeconds = 0;
  let totalSeconds = Number(vault.heartbeatInterval);
  let ringLabel = "Heartbeat";

  if (status === 0) {
    remainingSeconds = Math.max(0, heartbeatDeadline - chainTimestamp);
    totalSeconds = Number(vault.heartbeatInterval);
    ringLabel = "Active";
  } else if (status === 1) {
    remainingSeconds = Math.max(0, graceDeadline - chainTimestamp);
    totalSeconds = Number(vault.gracePeriod);
    ringLabel = "Grace";
  } else if (status === 2) {
    ringLabel = "Unlocked";
  } else if (status === 3) {
    ringLabel = "Settled";
  } else {
    ringLabel = "Closed";
  }

  const labelFor = (addr) => {
    const p = personaMap?.[addr.toLowerCase()];
    return p ? `${p.name} (${shortAddress(addr)})` : shortAddress(addr);
  };

  const isBusy = busyId === vault.id;

  return (
    <div className="group relative rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 backdrop-blur-md p-5 shadow-xl transition-all duration-300 hover:border-cyan-500/40">
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono text-xs text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700/60">
              VAULT #{vault.id}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${meta.bg} ${meta.text} ${meta.border}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${meta.dot} ${status <= 1 ? "animate-pulse" : ""}`} />
              {meta.label}
            </span>
            {hasSecretLock ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-2 py-0.5 rounded-full">
                <Lock className="w-3 h-3" /> Hash-Locked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 bg-slate-800/60 border border-slate-700/60 px-2 py-0.5 rounded-full">
                <Unlock className="w-3 h-3" /> Open Time-Lock
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-semibold text-white mt-2 tracking-tight">
            {vault.title}
          </h3>
        </div>

        <div className="text-right">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Locked Balance
          </div>
          <div className="font-mono text-2xl font-bold text-white">
            {Number(ethers.formatEther(vault.balance)).toFixed(4)}{" "}
            <span className="text-sm text-cyan-400 font-medium">ETH</span>
          </div>
        </div>
      </div>

      {/* Middle: Countdown Ring + Metadata */}
      <div className="flex flex-col sm:flex-row items-center gap-5 py-4 border-y border-slate-800/80">
        <CountdownRing
          status={status}
          remainingSeconds={remainingSeconds}
          totalSeconds={totalSeconds}
          label={ringLabel}
        />

        <div className="flex-1 w-full grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          <div>
            <span className="text-slate-500 block">Owner</span>
            <span className="font-mono text-slate-200 flex items-center gap-1">
              {labelFor(vault.owner)}
              {isOwner && (
                <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-1.5 rounded">
                  YOU
                </span>
              )}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Guardian (1x Extend)</span>
            <span className="font-mono text-slate-200 flex items-center gap-1">
              <Shield className="w-3 h-3 text-sky-400 shrink-0" />
              {vault.guardian === ethers.ZeroAddress
                ? "None"
                : labelFor(vault.guardian)}
              {vault.guardianUsed && (
                <span className="text-[10px] text-amber-400">(Used)</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Heartbeat / Grace</span>
            <span className="font-mono text-slate-300">
              {formatDuration(vault.heartbeatInterval)} /{" "}
              {formatDuration(vault.gracePeriod)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Last Check-In</span>
            <span className="font-mono text-slate-300">
              {new Date(Number(vault.lastCheckIn) * 1000).toLocaleTimeString()}
            </span>
          </div>
        </div>
      </div>

      {/* Beneficiary Split Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-slate-400 font-medium">
            Beneficiary Split ({vault.beneficiaries.length})
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            10,000 BPS (100%)
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
          {vault.beneficiaries.map((b, idx) => (
            <div
              key={b.account}
              style={{ width: `${Number(b.shareBps) / 100}%` }}
              className={`${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} ${
                b.claimed ? "opacity-35" : "opacity-90"
              } transition-all`}
              title={`${labelFor(b.account)}: ${(Number(b.shareBps) / 100).toFixed(2)}%`}
            />
          ))}
        </div>

        <div className="mt-2.5 space-y-1.5">
          {vault.beneficiaries.map((b, idx) => {
            const isMe =
              currentAddress &&
              b.account.toLowerCase() === currentAddress.toLowerCase();
            return (
              <div
                key={b.account}
                className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg border ${
                  isMe
                    ? "bg-emerald-500/10 border-emerald-500/30"
                    : "bg-slate-900/60 border-slate-800/70"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      SEGMENT_COLORS[idx % SEGMENT_COLORS.length]
                    }`}
                  />
                  <span className="font-mono text-slate-200">
                    {labelFor(b.account)}
                  </span>
                  {isMe && (
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 rounded">
                      YOU
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-slate-300">
                    {(Number(b.shareBps) / 100).toFixed(1)}%
                  </span>
                  {b.claimed && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" /> Claimed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role-Aware Actions */}
      <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2.5">
        {isOwner && (status === 0 || status === 1) && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={isBusy}
              onClick={() => onAction("checkIn", vault.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition disabled:opacity-50"
            >
              <Activity className="w-3.5 h-3.5" />
              {isBusy ? "Confirming..." : "Send Heartbeat"}
            </button>
            <button
              disabled={isBusy}
              onClick={() => setShowTopUp((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700 transition"
            >
              <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
              Top Up
            </button>
            <button
              disabled={isBusy}
              onClick={() => onAction("cancel", vault.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-medium text-xs border border-rose-500/30 transition"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        )}

        {showTopUp && (status === 0 || status === 1) && (
          <div className="flex items-center gap-2 bg-slate-900/90 p-2 rounded-xl border border-slate-700">
            <input
              type="number"
              step="0.1"
              min="0.01"
              value={topUpAmount}
              onChange={(e) => setTopUpAmount(e.target.value)}
              className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
            />
            <span className="text-xs text-slate-400 font-mono">ETH</span>
            <button
              disabled={isBusy}
              onClick={() => {
                onAction("fund", vault.id, topUpAmount);
                setShowTopUp(false);
              }}
              className="ml-auto px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition"
            >
              Deposit
            </button>
          </div>
        )}

        {isGuardian && (status === 0 || status === 1) && !vault.guardianUsed && (
          <button
            disabled={isBusy}
            onClick={() => onAction("guardianExtend", vault.id)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-semibold text-xs border border-sky-500/30 transition"
          >
            <UserCheck className="w-3.5 h-3.5" />
            Guardian: Trigger 1x Emergency Extension
          </button>
        )}

        {myBeneficiary && status === 2 && !myBeneficiary.claimed && (
          <div className="space-y-2 bg-emerald-500/5 border border-emerald-500/25 rounded-xl p-3">
            {hasSecretLock && (
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-cyan-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Enter recovery secret (e.g. satoshi-2026)"
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            )}
            <button
              disabled={isBusy}
              onClick={() => onAction("claim", vault.id, secretInput)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Claim My {(Number(myBeneficiary.shareBps) / 100).toFixed(1)}% Share
            </button>
          </div>
        )}

        {!isOwner && !isGuardian && (!myBeneficiary || status !== 2) && (
          <div className="text-[11px] text-slate-500 flex items-center justify-between">
            <span>
              {status === 2
                ? "Switch to a Beneficiary persona above to claim"
                : status === 0 || status === 1
                ? "Switch to Owner/Guardian persona or fast-forward time"
                : "Vault lifecycle complete"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
