import React from "react";
import { ShieldCheck, Cpu, Lock, ArrowRight, Layers, GitBranch } from "lucide-react";

export default function ArchitectureTab({ contractAddress, chainId }) {
  const states = [
    { name: "ACTIVE", color: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300", desc: "Owner alive; checkIn() resets timer" },
    { name: "GRACE_PERIOD", color: "border-amber-500/40 bg-amber-500/10 text-amber-300", desc: "Buffer window; Owner or Guardian can extend" },
    { name: "CLAIMABLE", color: "border-rose-500/40 bg-rose-500/10 text-rose-300", desc: "Heirs pull BPS shares (+ secret if locked)" },
    { name: "SETTLED", color: "border-slate-500/40 bg-slate-500/10 text-slate-300", desc: "All funds distributed; 0 wei dust" },
  ];

  const patterns = [
    {
      icon: ShieldCheck,
      title: "Checks-Effects-Interactions & ReentrancyGuard",
      desc: "State variables (claimed = true, balance -= payout) are updated before external ETH .call transfers, backed by OpenZeppelin ReentrancyGuard.",
    },
    {
      icon: Layers,
      title: "Pull-over-Push Multi-Heir Distribution",
      desc: "Each beneficiary independently pulls their share. One malicious or reverting recipient contract can never DoS other heirs.",
    },
    {
      icon: Lock,
      title: "Client-Side Keccak-256 Hash-Lock",
      desc: "Recovery passphrases are hashed in the browser before vault creation. Raw secrets never touch the mempool until claim time.",
    },
    {
      icon: Cpu,
      title: "Dust-Free Basis-Point Snapshot Math",
      desc: "Snapshot balance is captured on first claim so splits stay exact; the final claimant receives any remaining wei rounding dust.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-6">
        <div className="flex items-center gap-2 mb-3">
          <GitBranch className="w-5 h-5 text-cyan-400" />
          <h3 className="font-display text-lg font-bold text-white">
            Why Blockchain? (vs. Centralized Dead-Man's Switch)
          </h3>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          A centralized dead-man's switch requires trusting a company to custody your funds or keys, stay online for decades, and resist censorship or coercion.{" "}
          <span className="text-cyan-300 font-medium">ChronoVault</span> replaces corporate trust with deterministic EVM consensus: nobody—not even the protocol author—can touch locked ETH while the owner checks in, and once <code className="font-mono text-xs bg-slate-800 px-1.5 py-0.5 rounded">block.timestamp</code> passes the deadline, beneficiaries have a mathematical guarantee to claim without lawyers or intermediaries.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            Contract: {contractAddress || "Not deployed"}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            Chain ID: {chainId || "31337"}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-emerald-400">
            Solidity ^0.8.24 + OpenZeppelin
          </span>
        </div>
      </div>

      {/* State Machine */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-6">
        <h3 className="font-display text-base font-semibold text-white mb-4">
          Deterministic On-Chain State Machine
        </h3>
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
          {states.map((s, i) => (
            <React.Fragment key={s.name}>
              <div className={`flex-1 rounded-xl border p-3.5 ${s.color}`}>
                <div className="font-mono text-xs font-bold">{s.name}</div>
                <div className="text-[11px] opacity-85 mt-1">{s.desc}</div>
              </div>
              {i < states.length - 1 && (
                <ArrowRight className="w-4 h-4 text-slate-600 hidden md:block shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Security Patterns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {patterns.map((p) => {
          const Icon = p.icon;
          return (
            <div
              key={p.title}
              className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-5"
            >
              <div className="flex items-center gap-2.5 mb-2">
                <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                  <Icon className="w-4 h-4" />
                </div>
                <h4 className="font-display text-sm font-semibold text-white">
                  {p.title}
                </h4>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{p.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
