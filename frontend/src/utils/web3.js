import { ethers } from "ethers";

export const LOCAL_RPC_URL = "http://127.0.0.1:8545";

export const DEMO_PERSONAS = [
  { index: 0, name: "Alice", role: "Vault Owner", badge: "Owner", color: "cyan" },
  { index: 1, name: "Bob", role: "Primary Heir", badge: "Heir", color: "emerald" },
  { index: 2, name: "Charlie", role: "Backup Heir", badge: "Heir", color: "violet" },
  { index: 3, name: "Dana", role: "Public Good", badge: "Heir", color: "amber" },
  { index: 4, name: "Eve", role: "Trusted Guardian", badge: "Guardian", color: "sky" },
];

export const STATUS_META = {
  0: {
    key: "ACTIVE",
    label: "Active",
    ring: "#10b981",
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    border: "border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  1: {
    key: "GRACE_PERIOD",
    label: "Grace Period",
    ring: "#f59e0b",
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    border: "border-amber-500/30",
    dot: "bg-amber-400",
  },
  2: {
    key: "CLAIMABLE",
    label: "Claimable",
    ring: "#f43f5e",
    bg: "bg-rose-500/10",
    text: "text-rose-400",
    border: "border-rose-500/30",
    dot: "bg-rose-400",
  },
  3: {
    key: "SETTLED",
    label: "Settled",
    ring: "#64748b",
    bg: "bg-slate-500/10",
    text: "text-slate-300",
    border: "border-slate-500/30",
    dot: "bg-slate-400",
  },
  4: {
    key: "CANCELLED",
    label: "Cancelled",
    ring: "#475569",
    bg: "bg-slate-700/20",
    text: "text-slate-400",
    border: "border-slate-600/30",
    dot: "bg-slate-500",
  },
};

export function shortAddress(addr) {
  if (!addr || addr === ethers.ZeroAddress) return "None";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return "0s";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${rem}s`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}

export async function fastForwardHardhat(seconds) {
  const provider = new ethers.JsonRpcProvider(LOCAL_RPC_URL);
  await provider.send("evm_increaseTime", [Number(seconds)]);
  await provider.send("evm_mine", []);
}
