"use client";

export default function OccupancyBar({ occupancy, maxCap }: { occupancy: number; maxCap: number }) {
  const pct = Math.min(Math.round((occupancy / maxCap) * 100), 100);
  const color =
    pct >= 90 ? "#f87171" : pct >= 70 ? "#fb923c" : pct >= 50 ? "#fbbf24" : "#00e5a0";

  return (
    <div className="mb-2">
      <div className="flex justify-between text-[0.65rem] mb-1">
        <span className="text-slate-400">Occupancy</span>
        <span style={{ color }}>{occupancy} / {maxCap}</span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}
