"use client";

import { STOPS } from "@/lib/utils";

export default function StopsList({ currentIdx }: { currentIdx: number }) {
  return (
    <ul className="space-y-0">
      {STOPS.map((s, i) => {
        const isPast = i < currentIdx;
        const isCurrent = i === currentIdx;
        const eta = isPast ? "Passed" : isCurrent ? "Now" : `~${(i - currentIdx) * 3} min`;
        return (
          <li key={i} className="flex items-center gap-2.5 py-2 border-b border-white/5 last:border-b-0 text-sm">
            <div
              className={`w-2.5 h-2.5 rounded-full border-2 flex-shrink-0 ${
                isCurrent
                  ? "bg-emerald-400 border-emerald-400 shadow-[0_0_6px_rgba(0,229,160,0.5)]"
                  : isPast
                  ? "bg-slate-600 border-slate-600"
                  : "border-emerald-400"
              }`}
            />
            <span className="flex-1 font-medium">{s.name}</span>
            <span className={`font-mono text-xs font-semibold ${isPast ? "text-slate-500" : "text-emerald-400"}`}>
              {eta}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
