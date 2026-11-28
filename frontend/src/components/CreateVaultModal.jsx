import React, { useState } from "react";
import { ethers } from "ethers";
import { X, Plus, Trash2, Lock, Shield, Clock } from "lucide-react";

const INTERVAL_PRESETS = [
  { label: "60s (Demo)", value: 60 },
  { label: "5m (Demo)", value: 300 },
  { label: "7 Days", value: 7 * 86400 },
  { label: "30 Days", value: 30 * 86400 },
];

const GRACE_PRESETS = [
  { label: "30s", value: 30 },
  { label: "90s", value: 90 },
  { label: "3 Days", value: 3 * 86400 },
];

export default function CreateVaultModal({
  open,
  onClose,
  onCreate,
  personaAddresses,
  busy,
}) {
  const [title, setTitle] = useState("My Emergency Crypto Vault");
  const [ethAmount, setEthAmount] = useState("1.5");
  const [heartbeat, setHeartbeat] = useState(300);
  const [grace, setGrace] = useState(90);
  const [guardian, setGuardian] = useState(personaAddresses?.[4] || "");
  const [secret, setSecret] = useState("");
  const [beneficiaries, setBeneficiaries] = useState([
    { account: personaAddresses?.[1] || "", sharePct: 70 },
    { account: personaAddresses?.[2] || "", sharePct: 30 },
  ]);

  if (!open) return null;

  const totalPct = beneficiaries.reduce(
    (sum, b) => sum + (Number(b.sharePct) || 0),
    0
  );
  const secretHashPreview = secret.trim()
    ? ethers.keccak256(ethers.toUtf8Bytes(secret.trim()))
    : ethers.ZeroHash;

  const addBeneficiary = () => {
    if (beneficiaries.length >= 10) return;
    setBeneficiaries([...beneficiaries, { account: "", sharePct: 0 }]);
  };

  const removeBeneficiary = (idx) => {
    if (beneficiaries.length <= 1) return;
    setBeneficiaries(beneficiaries.filter((_, i) => i !== idx));
  };

  const updateBeneficiary = (idx, field, value) => {
    setBeneficiaries(
      beneficiaries.map((b, i) => (i === idx ? { ...b, [field]: value } : b))
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (Math.abs(totalPct - 100) > 0.001) return;
    const formatted = beneficiaries.map((b) => ({
      account: b.account.trim(),
      shareBps: Math.round(Number(b.sharePct) * 100),
    }));
    onCreate({
      title: title.trim(),
      ethAmount,
      heartbeatInterval: heartbeat,
      gracePeriod: grace,
      guardian: guardian.trim() || ethers.ZeroAddress,
      secretHash: secretHashPreview,
      beneficiaries: formatted,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0B0F17] p-6 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Deploy New ChronoVault
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Non-custodial time-locked & optional hash-locked smart contract vault
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Vault Title
              </label>
              <input
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Deposit (ETH)
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={ethAmount}
                onChange={(e) => setEthAmount(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Timers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                Heartbeat Interval
              </label>
              <div className="flex flex-wrap gap-1.5">
                {INTERVAL_PRESETS.map((p) => (
                  <button
                    type="button"
                    key={p.value}
                    onClick={() => setHeartbeat(p.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition ${
                      heartbeat === p.value
                        ? "bg-cyan-500/20 border-cyan-400 text-cyan-300"
                        : "bg-slate-900 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Grace Period
              </label>
              <div className="flex flex-wrap gap-1.5">
                {GRACE_PRESETS.map((p) => (
                  <button
                    type="button"
                    key={p.value}
                    onClick={() => setGrace(p.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition ${
                      grace === p.value
                        ? "bg-amber-500/20 border-amber-400 text-amber-300"
                        : "bg-slate-900 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Guardian & Secret Hash-Lock */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                <Shield className="w-3.5 h-3.5 text-sky-400" />
                Guardian Address (Optional)
              </label>
              <input
                placeholder="0x000... (optional)"
                value={guardian}
                onChange={(e) => setGuardian(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                <Lock className="w-3.5 h-3.5 text-cyan-400" />
                Recovery Passphrase (Optional)
              </label>
              <input
                placeholder="Leave blank for open time-lock"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {secret.trim() && (
            <div className="rounded-xl bg-cyan-500/5 border border-cyan-500/20 px-3 py-2 text-[11px] font-mono text-cyan-300 break-all">
              Client-Side Keccak-256 Hash-Lock: {secretHashPreview}
            </div>
          )}

          {/* Beneficiaries */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-300">
                Beneficiaries & Percentage Split
              </label>
              <span
                className={`font-mono text-xs font-semibold ${
                  Math.abs(totalPct - 100) < 0.001
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
                Total: {totalPct}%
              </span>
            </div>

            <div className="space-y-2">
              {beneficiaries.map((b, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    required
                    placeholder="0x... beneficiary address"
                    value={b.account}
                    onChange={(e) =>
                      updateBeneficiary(idx, "account", e.target.value)
                    }
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                  />
                  <div className="flex items-center gap-1">
                    <input
                      required
                      type="number"
                      min="1"
                      max="100"
                      value={b.sharePct}
                      onChange={(e) =>
                        updateBeneficiary(idx, "sharePct", e.target.value)
                      }
                      className="w-16 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs font-mono text-white text-right focus:outline-none focus:border-cyan-500"
                    />
                    <span className="text-xs text-slate-400">%</span>
                  </div>
                  {beneficiaries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBeneficiary(idx)}
                      className="p-2 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addBeneficiary}
              className="mt-2 inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Add Beneficiary
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || Math.abs(totalPct - 100) > 0.001}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 disabled:opacity-50 transition"
            >
              {busy ? "Deploying Vault..." : "Create & Lock ETH"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
