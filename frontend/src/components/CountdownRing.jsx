import React from "react";
import { STATUS_META, formatDuration } from "../utils/web3";

export default function CountdownRing({
  status,
  remainingSeconds,
  totalSeconds,
  label,
}) {
  const meta = STATUS_META[status] || STATUS_META[0];
  const size = 96;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let ratio = 0;
  if (status === 0 || status === 1) {
    ratio = totalSeconds > 0 ? Math.min(1, Math.max(0, remainingSeconds / totalSeconds)) : 0;
  } else if (status === 2) {
    ratio = 1;
  }

  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="relative flex items-center justify-center w-24 h-24 shrink-0">
      <svg className="w-24 h-24 -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={meta.ring}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
        <span className="font-mono text-xs font-semibold text-slate-100 leading-tight">
          {status === 0 || status === 1
            ? formatDuration(remainingSeconds)
            : meta.label}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">
          {label}
        </span>
      </div>
    </div>
  );
}
