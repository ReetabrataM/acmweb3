import React, { useEffect, useState, useCallback, useMemo } from "react";
import { ethers } from "ethers";
import {
  Shield,
  Plus,
  FastForward,
  Wallet,
  Clock,
  Layers,
  Activity,
  Cpu,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import deployment from "./contracts/deployment.json";
import VaultCard from "./components/VaultCard";
import CreateVaultModal from "./components/CreateVaultModal";
import EventFeed from "./components/EventFeed";
import ArchitectureTab from "./components/ArchitectureTab";
import {
  DEMO_PERSONAS,
  LOCAL_RPC_URL,
  shortAddress,
  fastForwardHardhat,
} from "./utils/web3";

export default function App() {
  const [walletMode, setWalletMode] = useState("local"); // "local" | "metamask"
  const [selectedPersonaIdx, setSelectedPersonaIdx] = useState(0);
  const [personaAddresses, setPersonaAddresses] = useState([]);
  const [currentAddress, setCurrentAddress] = useState("");
  const [currentBalance, setCurrentBalance] = useState("0.0000");
  const [chainTimestamp, setChainTimestamp] = useState(Math.floor(Date.now() / 1000));
  const [chainId, setChainId] = useState(31337);

  const [vaults, setVaults] = useState([]);
  const [events, setEvents] = useState([]);
  const [activeTab, setActiveTab] = useState("vaults"); // "vaults" | "events" | "architecture"
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState(null);
  const [rpcError, setRpcError] = useState("");

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const personaMap = useMemo(() => {
    const map = {};
    personaAddresses.forEach((addr, idx) => {
      if (addr && DEMO_PERSONAS[idx]) {
        map[addr.toLowerCase()] = DEMO_PERSONAS[idx];
      }
    });
    return map;
  }, [personaAddresses]);

  const getProviderAndSigner = useCallback(async () => {
    if (walletMode === "metamask" && window.ethereum) {
      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      await browserProvider.send("eth_requestAccounts", []);
      const signer = await browserProvider.getSigner();
      return { provider: browserProvider, signer };
    }
    const localProvider = new ethers.JsonRpcProvider(LOCAL_RPC_URL);
    const signer = await localProvider.getSigner(selectedPersonaIdx);
    return { provider: localProvider, signer };
  }, [walletMode, selectedPersonaIdx]);

  const loadChainData = useCallback(async () => {
    try {
      const { provider, signer } = await getProviderAndSigner();
      const network = await provider.getNetwork();
      setChainId(Number(network.chainId));

      if (walletMode === "local") {
        const accounts = await provider.listAccounts();
        setPersonaAddresses(accounts.slice(0, 5).map((a) => a.address));
      }

      const addr = await signer.getAddress();
      setCurrentAddress(addr);
      const bal = await provider.getBalance(addr);
      setCurrentBalance(Number(ethers.formatEther(bal)).toFixed(4));

      const block = await provider.getBlock("latest");
      if (block) setChainTimestamp(Number(block.timestamp));

      if (!deployment?.address) {
        setRpcError("Contract not deployed yet. Run deploy script.");
        return;
      }

      const contract = new ethers.Contract(
        deployment.address,
        deployment.abi,
        provider
      );

      const total = Number(await contract.getTotalVaults());
      const loaded = [];
      for (let id = total; id >= 1; id--) {
        const [v, status] = await contract.getVault(id);
        const beneficiaries = await contract.getBeneficiaries(id);
        loaded.push({
          id: Number(v.id),
          title: v.title,
          owner: v.owner,
          guardian: v.guardian,
          balance: v.balance,
          heartbeatInterval: Number(v.heartbeatInterval),
          gracePeriod: Number(v.gracePeriod),
          lastCheckIn: Number(v.lastCheckIn),
          secretHash: v.secretHash,
          guardianUsed: v.guardianUsed,
          status: Number(status),
          beneficiaries: beneficiaries.map((b) => ({
            account: b.account,
            shareBps: Number(b.shareBps),
            claimed: b.claimed,
          })),
        });
      }
      setVaults(loaded);

      // Query recent contract events
      const logs = await contract.queryFilter("*", 0, "latest");
      const parsedEvents = logs
        .slice(-25)
        .reverse()
        .map((log) => {
          const name = log.fragment?.name || "Event";
          let summary = "";
          if (name === "VaultCreated") {
            summary = `Vault #${log.args[0]} "${log.args[3]}" locked ${ethers.formatEther(log.args[4])} ETH`;
          } else if (name === "HeartbeatCheckedIn") {
            summary = `Vault #${log.args[0]} heartbeat confirmed by ${shortAddress(log.args[1])}`;
          } else if (name === "VaultFunded") {
            summary = `Vault #${log.args[0]} topped up +${ethers.formatEther(log.args[2])} ETH`;
          } else if (name === "GuardianExtended") {
            summary = `Vault #${log.args[0]} extended by Guardian ${shortAddress(log.args[1])}`;
          } else if (name === "BeneficiaryClaimed") {
            summary = `Vault #${log.args[0]} claimed ${ethers.formatEther(log.args[2])} ETH by ${shortAddress(log.args[1])}`;
          } else if (name === "VaultCancelled") {
            summary = `Vault #${log.args[0]} cancelled; refunded ${ethers.formatEther(log.args[2])} ETH`;
          } else {
            summary = `Vault #${log.args[0]}`;
          }
          return {
            name,
            summary,
            blockNumber: log.blockNumber,
            txHash: log.transactionHash,
          };
        });
      setEvents(parsedEvents);
      setRpcError("");
    } catch (err) {
      setRpcError(
        "Unable to reach local Hardhat RPC (http://127.0.0.1:8545). Make sure the local node is running."
      );
    }
  }, [getProviderAndSigner, walletMode]);

  useEffect(() => {
    loadChainData();
  }, [loadChainData]);

  // Smooth 1-second local clock tick for live countdown rings
  useEffect(() => {
    const timer = setInterval(() => {
      setChainTimestamp((t) => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const decodeError = (err, contractInterface) => {
    const data = err?.data || err?.info?.error?.data;
    if (data && contractInterface) {
      try {
        const parsed = contractInterface.parseError(data);
        if (parsed) return `Contract Error: ${parsed.name}`;
      } catch {}
    }
    return err?.shortMessage || err?.message || "Transaction failed";
  };

  const handleAction = async (action, vaultId, arg) => {
    setBusyId(vaultId);
    try {
      const { signer } = await getProviderAndSigner();
      const contract = new ethers.Contract(
        deployment.address,
        deployment.abi,
        signer
      );

      let tx;
      if (action === "checkIn") {
        tx = await contract.checkIn(vaultId);
      } else if (action === "fund") {
        tx = await contract.fundVault(vaultId, {
          value: ethers.parseEther(String(arg)),
        });
      } else if (action === "guardianExtend") {
        tx = await contract.guardianExtend(vaultId);
      } else if (action === "claim") {
        tx = await contract.claim(vaultId, arg || "");
      } else if (action === "cancel") {
        tx = await contract.emergencyWithdrawAndCancel(vaultId);
      }

      await tx.wait();
      showToast("success", `Transaction confirmed (${shortAddress(tx.hash)})`);
      await loadChainData();
    } catch (err) {
      const iface = new ethers.Interface(deployment.abi);
      showToast("error", decodeError(err, iface));
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateVault = async (payload) => {
    setCreating(true);
    try {
      const { signer } = await getProviderAndSigner();
      const contract = new ethers.Contract(
        deployment.address,
        deployment.abi,
        signer
      );
      const tx = await contract.createVault(
        payload.title,
        payload.heartbeatInterval,
        payload.gracePeriod,
        payload.guardian,
        payload.secretHash,
        payload.beneficiaries,
        { value: ethers.parseEther(String(payload.ethAmount)) }
      );
      await tx.wait();
      setCreateOpen(false);
      showToast("success", `Vault "${payload.title}" deployed on-chain!`);
      await loadChainData();
    } catch (err) {
      const iface = new ethers.Interface(deployment.abi);
      showToast("error", decodeError(err, iface));
    } finally {
      setCreating(false);
    }
  };

  const handleTimeTravel = async (seconds) => {
    try {
      await fastForwardHardhat(seconds);
      showToast("success", `Fast-forwarded EVM clock by +${seconds}s`);
      await loadChainData();
    } catch (err) {
      showToast("error", "Time-travel only works on local Hardhat node");
    }
  };

  const totalTvl = vaults.reduce(
    (sum, v) => sum + Number(ethers.formatEther(v.balance)),
    0
  );
  const activeCount = vaults.filter((v) => v.status === 0 || v.status === 1).length;
  const claimableCount = vaults.filter((v) => v.status === 2).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#06080D]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Shield className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="font-display font-bold text-lg tracking-tight text-white flex items-center gap-2">
                ChronoVault
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  EVM Protocol
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Trustless Dead-Man's Switch & Multi-Heir Legacy Escrow
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
              <button
                onClick={() => setWalletMode("local")}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  walletMode === "local"
                    ? "bg-slate-800 text-cyan-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Local Demo Signers
              </button>
              <button
                onClick={() => setWalletMode("metamask")}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  walletMode === "metamask"
                    ? "bg-slate-800 text-cyan-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                MetaMask
              </button>
            </div>

            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition"
            >
              <Plus className="w-4 h-4" />
              Deploy Vault
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {rpcError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{rpcError}</span>
            </div>
            <button
              onClick={loadChainData}
              className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 font-medium"
            >
              Retry
            </button>
          </div>
        )}

        {/* Persona Switcher + Time Travel Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Active Signer / Persona Bar */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-4">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-cyan-400" />
                {walletMode === "local"
                  ? "One-Click Role Switcher (Hardhat Local Signers)"
                  : "Connected Browser Wallet"}
              </span>
              <span className="font-mono text-xs text-emerald-400">
                {currentBalance} ETH
              </span>
            </div>

            {walletMode === "local" ? (
              <div className="flex flex-wrap gap-2">
                {DEMO_PERSONAS.map((p) => {
                  const active = selectedPersonaIdx === p.index;
                  return (
                    <button
                      key={p.index}
                      onClick={() => setSelectedPersonaIdx(p.index)}
                      className={`px-3 py-1.5 rounded-xl text-xs border transition flex items-center gap-2 ${
                        active
                          ? "bg-cyan-500/15 border-cyan-400/60 text-white"
                          : "bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                      }`}
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {p.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="font-mono text-xs text-slate-200 bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-800">
                {currentAddress || "Not connected"}
              </div>
            )}
          </div>

          {/* EVM Time Machine */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <FastForward className="w-3.5 h-3.5 text-amber-400" />
                EVM Time-Travel Simulator (Demo)
              </span>
              <button
                onClick={loadChainData}
                className="text-slate-400 hover:text-cyan-400 transition"
                title="Refresh chain state"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "+30s", sec: 30 },
                { label: "+2m", sec: 120 },
                { label: "+5m", sec: 300 },
                { label: "+1h", sec: 3600 },
              ].map((btn) => (
                <button
                  key={btn.sec}
                  onClick={() => handleTimeTravel(btn.sec)}
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25 font-mono text-xs font-semibold transition"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-4">
            <div className="text-xs text-slate-400">Total Value Locked</div>
            <div className="font-mono text-2xl font-bold text-white mt-1">
              {totalTvl.toFixed(2)}{" "}
              <span className="text-sm text-cyan-400">ETH</span>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-4">
            <div className="text-xs text-slate-400">Active / Grace Vaults</div>
            <div className="font-mono text-2xl font-bold text-emerald-400 mt-1">
              {activeCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-4">
            <div className="text-xs text-slate-400">Ready to Claim</div>
            <div className="font-mono text-2xl font-bold text-rose-400 mt-1">
              {claimableCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-4">
            <div className="text-xs text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400" /> Chain Block Time
            </div>
            <div className="font-mono text-sm font-semibold text-slate-200 mt-2">
              {new Date(chainTimestamp * 1000).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
          {[
            { id: "vaults", label: `Vaults (${vaults.length})`, icon: Layers },
            { id: "events", label: `Event Telemetry (${events.length})`, icon: Activity },
            { id: "architecture", label: "Architecture & Security", icon: Cpu },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {activeTab === "vaults" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {vaults.map((v) => (
              <VaultCard
                key={v.id}
                vault={v}
                chainTimestamp={chainTimestamp}
                currentAddress={currentAddress}
                personaMap={personaMap}
                onAction={handleAction}
                busyId={busyId}
              />
            ))}
          </div>
        )}

        {activeTab === "events" && <EventFeed events={events} />}

        {activeTab === "architecture" && (
          <ArchitectureTab
            contractAddress={deployment?.address}
            chainId={chainId}
          />
        )}
      </main>

      <CreateVaultModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateVault}
        personaAddresses={personaAddresses}
        busy={creating}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-2xl text-xs font-medium backdrop-blur-md ${
            toast.type === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : "bg-rose-950/90 border-rose-500/40 text-rose-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
