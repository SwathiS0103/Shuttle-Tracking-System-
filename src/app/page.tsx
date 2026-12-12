"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  function go(role: string) {
    if (!name.trim()) {
      setError("Please enter your name");
      setTimeout(() => setError(""), 2000);
      return;
    }
    sessionStorage.setItem("shuttle_user_name", name.trim());
    sessionStorage.setItem("shuttle_user_id", name.trim().toLowerCase().replace(/\s+/g, "_") + "_" + Date.now().toString(36));
    router.push(`/${role}`);
  }

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6 py-[var(--safe-top)] pb-[var(--safe-bottom)] bg-[#06080f] relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: "repeating-linear-gradient(0deg,transparent,transparent 99px,rgba(255,255,255,0.4) 99px,rgba(255,255,255,0.4) 100px),repeating-linear-gradient(90deg,transparent,transparent 99px,rgba(255,255,255,0.4) 99px,rgba(255,255,255,0.4) 100px)"
      }} />
      <div className="absolute top-0 left-1/4 w-[600px] h-[400px] bg-emerald-500/5 rounded-full blur-3xl" />

      {error && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-red-500 text-white px-5 py-2 rounded-xl text-sm font-semibold z-50 max-w-[calc(100vw-2rem)]" style={{ top: "max(1rem, var(--safe-top))" }}>
          {error}
        </div>
      )}

      <div className="text-center mb-6 sm:mb-8 relative z-10 w-full max-w-md">
        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-emerald-400 to-sky-400 rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4 text-3xl sm:text-4xl shadow-[0_10px_35px_rgba(0,229,160,0.25)]">
          🚐
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-sky-400 bg-clip-text text-transparent">
          ShuttleSync
        </h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">Intelligent Campus Shuttle GPS System</p>
        <span className="inline-block mt-2 sm:mt-3 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-[0.65rem] font-semibold text-emerald-400 uppercase tracking-wider">
          VIT Yantra Hackathon
        </span>
      </div>

      <div className="w-full max-w-sm mb-4 sm:mb-6 relative z-10 px-1">
        <label className="block text-center text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Your Name
        </label>
        <div className="bg-[#0d1117] border border-[#1c2333] rounded-xl p-1 focus-within:border-emerald-400 focus-within:shadow-[0_0_15px_rgba(0,229,160,0.1)] transition-all">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && name && go("driver")}
            placeholder="Enter your name"
            maxLength={30}
            className="w-full bg-transparent text-white text-center text-base sm:text-lg py-3 px-3 outline-none placeholder:text-slate-600 min-h-[44px]"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md relative z-10 px-1">
        <button
          onClick={() => go("driver")}
          className="flex-1 min-h-[48px] sm:min-h-0 bg-[#0d1117] border border-[#1c2333] rounded-2xl p-4 sm:p-6 text-center cursor-pointer transition-all active:scale-[0.98] hover:border-emerald-400 hover:shadow-[0_10px_30px_rgba(0,229,160,0.08)] group relative overflow-hidden touch-manipulation"
        >
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-emerald-400 to-sky-400 transform scale-x-0 group-hover:scale-x-100 transition-transform" />
          <div className="text-3xl sm:text-4xl mb-2 sm:mb-3">🚐</div>
          <h2 className="text-base sm:text-lg font-bold text-emerald-400">Driver</h2>
          <p className="text-[0.7rem] sm:text-xs text-slate-400 mt-0.5 sm:mt-1">Share GPS, see all passengers live</p>
        </button>
        <button
          onClick={() => go("student")}
          className="flex-1 min-h-[48px] sm:min-h-0 bg-[#0d1117] border border-[#1c2333] rounded-2xl p-4 sm:p-6 text-center cursor-pointer transition-all active:scale-[0.98] hover:border-sky-400 hover:shadow-[0_10px_30px_rgba(56,189,248,0.08)] group relative overflow-hidden touch-manipulation"
        >
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-sky-400 to-purple-400 transform scale-x-0 group-hover:scale-x-100 transition-transform" />
          <div className="text-3xl sm:text-4xl mb-2 sm:mb-3">🎓</div>
          <h2 className="text-base sm:text-lg font-bold text-sky-400">Student</h2>
          <p className="text-[0.7rem] sm:text-xs text-slate-400 mt-0.5 sm:mt-1">See all shuttles, pick nearest, track live</p>
        </button>
      </div>
    </div>
  );
}
