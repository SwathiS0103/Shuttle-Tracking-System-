"use client";

import type { AlertData } from "@/lib/utils";

const STYLES: Record<string, string> = {
  danger: "bg-red-500/10 border-l-[3px] border-l-red-400",
  warn: "bg-orange-500/10 border-l-[3px] border-l-orange-400",
  info: "bg-sky-500/10 border-l-[3px] border-l-sky-400",
  ok: "bg-emerald-500/10 border-l-[3px] border-l-emerald-400",
};

export default function AlertCard({ alert }: { alert: AlertData }) {
  const time = new Date(alert.time).toLocaleTimeString();
  return (
    <div className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg mb-2 text-sm animate-slideIn ${STYLES[alert.type] || STYLES.info}`}>
      <span className="text-xl flex-shrink-0">{alert.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-[0.8rem]">{alert.title}</div>
        <div className="text-[0.68rem] text-slate-400 mt-0.5">{alert.desc}</div>
      </div>
      <span className="text-[0.6rem] text-slate-500 font-mono flex-shrink-0">{time}</span>
    </div>
  );
}
