import React from "react";
import { Radio } from "lucide-react";
import { shortAddress } from "../utils/web3";

export default function EventFeed({ events }) {
  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0B0F17]/90 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
          <h3 className="font-display text-sm font-semibold text-white">
            Live On-Chain Event Telemetry
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          {events.length} events
        </span>
      </div>

      {events.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          No contract events recorded yet.
        </p>
      ) : (
        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
          {events.map((ev, i) => (
            <div
              key={`${ev.txHash}-${i}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-900/70 border border-slate-800/80 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                  {ev.name}
                </span>
                <span className="text-slate-300">{ev.summary}</span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-slate-500 shrink-0">
                <span>Block #{ev.blockNumber}</span>
                <span>{shortAddress(ev.txHash)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
