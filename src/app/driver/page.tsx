"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { db } from "@/lib/firebase";
import { ref, update, onValue, onDisconnect, remove } from "firebase/database";
import { STOPS, PASSENGER_COLORS, haversine, nearestStop, formatDist, type PassengerData, type AlertData, type PaymentRecord } from "@/lib/utils";
import OccupancyBar from "@/components/OccupancyBar";
import StopsList from "@/components/StopsList";
import AlertCard from "@/components/AlertCard";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

export default function DriverPage() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [userId, setUserId] = useState("");
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [speed, setSpeed] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [updateCount, setUpdateCount] = useState(0);
  const [occupancy, setOccupancy] = useState(0);
  const [maxCap] = useState(40);
  const [curStopIdx, setCurStopIdx] = useState(0);
  const [passengers, setPassengers] = useState<Record<string, PassengerData>>({});
  const [alerts, setAlerts] = useState<AlertData[]>([]);
  const [tab, setTab] = useState("live");
  const [gpsStatus, setGpsStatus] = useState<"wait" | "on" | "off">("wait");
  const [gpsText, setGpsText] = useState("Waiting for GPS...");

  const watchRef = useRef<number | null>(null);
  const prevPosRef = useRef<{ lat: number; lng: number } | null>(null);
  const countRef = useRef(0);
  const seenPaymentIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const n = sessionStorage.getItem("shuttle_user_name");
    const id = sessionStorage.getItem("shuttle_user_id");
    if (!n || !id) { router.push("/"); return; }
    setUserName(n);
    setUserId(id);
  }, [router]);

  // Listen for passengers following this shuttle
  useEffect(() => {
    if (!userId) return;
    const passRef = ref(db, "passengers");
    const unsub = onValue(passRef, (snap) => {
      const data = snap.val() || {};
      const mine: Record<string, PassengerData> = {};
      Object.entries(data).forEach(([id, p]) => {
        const pd = p as PassengerData;
        if (pd.following === userId) mine[id] = pd;
      });
      setPassengers(mine);
    });
    return () => unsub();
  }, [userId]);

  const addAlert = useCallback((a: AlertData) => {
    setAlerts((prev) => [a, ...prev].slice(0, 50));
  }, []);

  // Listen for payments to this shuttle (driver sees "Student X paid ₹Y")
  useEffect(() => {
    if (!userId) return;
    const paymentsRef = ref(db, `payments/${userId}`);
    const unsub = onValue(paymentsRef, (snap) => {
      const data = snap.val() || {};
      const seen = seenPaymentIdsRef.current;
      Object.entries(data).forEach(([id, p]) => {
        if (seen.has(id)) return;
        seen.add(id);
        const pay = p as PaymentRecord;
        const ts = pay.ts || Date.now();
        const dateStr = new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
        addAlert({
          type: "ok",
          icon: "💰",
          title: "Payment received",
          desc: `${pay.studentName || "Student"} paid ₹${pay.amount || "—"} · ${dateStr}`,
          time: ts,
        });
      });
    });
    return () => unsub();
  }, [userId, addAlert]);

  function startSharing() {
    if (!navigator.geolocation) { setGpsText("GPS not available!"); setGpsStatus("off"); return; }
    setIsSharing(true);
    const shuttleRef = ref(db, `shuttles/${userId}`);
    onDisconnect(shuttleRef).remove();

    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, speed: spd, accuracy: acc } = pos.coords;
        if (prevPosRef.current) {
          const moved = haversine(prevPosRef.current.lat, prevPosRef.current.lng, lat, lng) * 1000;
          if (moved < 2) return;
        }
        prevPosRef.current = { lat, lng };
        countRef.current++;

        const speedKmh = spd ? Math.round(spd * 3.6) : 0;
        const stopIdx = nearestStop(lat, lng);

        setMyPos({ lat, lng });
        setSpeed(speedKmh);
        setAccuracy(Math.round(acc || 0));
        setUpdateCount(countRef.current);
        setCurStopIdx(stopIdx);
        setGpsStatus("on");
        setGpsText(`GPS Active — ${lat.toFixed(5)}, ${lng.toFixed(5)}`);

        update(shuttleRef, {
          name: sessionStorage.getItem("shuttle_user_name"),
          lat, lng, speed: speedKmh, accuracy: Math.round(acc || 0),
          occupancy, maxCap: 40,
          currentStop: STOPS[stopIdx]?.name || "--",
          curStopIdx: stopIdx, ts: Date.now(), online: true,
        });

        if (speedKmh > 40) {
          addAlert({ type: "danger", icon: "🏎️", title: "Overspeeding!", desc: `${speedKmh} km/h — Campus limit 40`, time: Date.now() });
        }
      },
      (err) => { setGpsStatus("off"); setGpsText("GPS Error: " + err.message); },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
    );
  }

  function stopSharing() {
    setIsSharing(false);
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    if (userId) remove(ref(db, `shuttles/${userId}`));
  }

  // Update Firebase when occupancy changes
  useEffect(() => {
    if (isSharing && userId) {
      update(ref(db, `shuttles/${userId}`), { occupancy, maxCap });
    }
  }, [occupancy, maxCap, isSharing, userId]);

  function changeOcc(d: number) {
    setOccupancy((prev) => {
      const next = Math.max(0, Math.min(maxCap + 10, prev + d));
      const pct = (next / maxCap) * 100;
      if (pct >= 100) addAlert({ type: "danger", icon: "🚨", title: "Overcrowded!", desc: `${next}/${maxCap} — exceeds capacity`, time: Date.now() });
      else if (pct >= 85) addAlert({ type: "warn", icon: "⚠️", title: "Near Capacity", desc: `${next}/${maxCap}`, time: Date.now() });
      return next;
    });
  }

  const passCount = Object.keys(passengers).length;
  const tabs = [
    { id: "live", label: "📡 Live" },
    { id: "passengers", label: `👥 Passengers (${passCount})` },
    { id: "route", label: "🗺️ Route" },
    { id: "alerts", label: `⚠️ Alerts${alerts.length ? ` (${alerts.length})` : ""}` },
  ];

  const occPct = maxCap ? Math.round((occupancy / maxCap) * 100) : 0;
  const occColor = occPct >= 90 ? "text-red-400" : occPct >= 70 ? "text-orange-400" : occPct >= 50 ? "text-yellow-400" : "text-emerald-400";

  return (
    <div className="h-[100dvh] flex flex-col bg-[#06080f] text-white overflow-hidden">
      {/* Topbar */}
      <div className="flex items-center justify-between px-3 py-2 min-h-[44px] bg-[#0d1117] border-b border-[#1c2333] z-50 safe-top safe-x" style={{ paddingTop: "max(0.5rem, var(--safe-top))" }}>
        <button onClick={() => { stopSharing(); router.push("/"); }} className="text-xs border border-[#1c2333] px-3 py-2 rounded-md hover:border-emerald-400 transition-colors min-h-[44px] flex items-center touch-manipulation">
          ← Exit
        </button>
        <span className="font-mono text-xs font-semibold text-emerald-400 truncate max-w-[40%]">🚐 {userName}</span>
        <div className="flex items-center gap-1.5 text-[0.68rem] font-semibold px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 min-h-[28px]">
          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isSharing ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`} />
          {isSharing ? "LIVE" : "OFFLINE"}
        </div>
      </div>

      {/* Map */}
      <MapView
        myPos={myPos}
        myType="shuttle"
        myName={userName}
        passengers={passengers}
        occupancy={occupancy}
        maxCap={maxCap}
        colors={PASSENGER_COLORS}
      />

      {/* Panel */}
      <div className="bg-[#0d1117] border-t border-[#1c2333] z-50 max-h-[50dvh] min-h-[180px] overflow-y-auto safe-bottom" style={{ paddingBottom: "max(0.75rem, var(--safe-bottom))" }}>
        {/* Tabs */}
        <div className="flex border-b border-[#1c2333] sticky top-0 bg-[#0d1117] z-10">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2.5 min-h-[44px] text-center text-[0.6rem] sm:text-[0.65rem] font-semibold uppercase tracking-wide border-b-2 transition-colors touch-manipulation ${
                tab === t.id ? "text-emerald-400 border-emerald-400" : "text-slate-600 border-transparent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-3">
          {/* LIVE TAB */}
          {tab === "live" && (
            <>
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#151b25] rounded-lg mb-2 text-xs">
                <div className={`w-2 h-2 rounded-full ${gpsStatus === "on" ? "bg-emerald-400 shadow-[0_0_5px_rgba(0,229,160,0.5)]" : gpsStatus === "off" ? "bg-red-400" : "bg-orange-400 animate-pulse"}`} />
                <span className="text-slate-300">{gpsText}</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mb-2">
                <div className="bg-[#151b25] rounded-lg p-2 text-center">
                  <div className="text-[0.5rem] uppercase tracking-wide text-slate-500">Speed</div>
                  <div className="font-mono text-lg font-bold text-emerald-400">{speed} <span className="text-[0.6rem]">km/h</span></div>
                </div>
                <div className="bg-[#151b25] rounded-lg p-2 text-center">
                  <div className="text-[0.5rem] uppercase tracking-wide text-slate-500">Accuracy</div>
                  <div className="font-mono text-lg font-bold text-sky-400">{accuracy}<span className="text-[0.6rem]">m</span></div>
                </div>
                <div className="bg-[#151b25] rounded-lg p-2 text-center">
                  <div className="text-[0.5rem] uppercase tracking-wide text-slate-500">Updates</div>
                  <div className="font-mono text-lg font-bold text-orange-400">{updateCount}</div>
                </div>
              </div>

              <OccupancyBar occupancy={occupancy} maxCap={maxCap} />

              <div className="flex items-center justify-center gap-4 my-2">
                <button onClick={() => changeOcc(-1)} className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-[#1c2333] bg-[#151b25] text-xl flex items-center justify-center hover:border-emerald-400 hover:bg-emerald-500/10 transition-all touch-manipulation">−</button>
                <span className={`font-mono text-3xl font-bold ${occColor}`}>{occupancy}</span>
                <button onClick={() => changeOcc(1)} className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-[#1c2333] bg-[#151b25] text-xl flex items-center justify-center hover:border-emerald-400 hover:bg-emerald-500/10 transition-all touch-manipulation">+</button>
              </div>

              <button
                onClick={() => isSharing ? stopSharing() : startSharing()}
                className={`w-full py-3 min-h-[48px] rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 touch-manipulation active:scale-[0.98] ${
                  isSharing
                    ? "bg-gradient-to-r from-red-500 to-red-400 text-white"
                    : "bg-gradient-to-r from-emerald-400 to-emerald-500 text-[#06080f] shadow-[0_4px_15px_rgba(0,229,160,0.2)]"
                }`}
              >
                {isSharing ? "⏹ Stop Sharing" : "📡 Start Sharing Location"}
              </button>
            </>
          )}

          {/* PASSENGERS TAB */}
          {tab === "passengers" && (
            <>
              <p className="text-xs text-slate-400 mb-2">Live passengers tracking your shuttle:</p>
              {passCount === 0 ? (
                <div className="text-center text-slate-500 py-8 text-sm">No passengers yet</div>
              ) : (
                <ul className="space-y-0">
                  {Object.entries(passengers).map(([id, p], i) => {
                    const dist = myPos ? haversine(myPos.lat, myPos.lng, p.lat, p.lng) : 0;
                    const color = PASSENGER_COLORS[i % PASSENGER_COLORS.length];
                    return (
                      <li key={id} className="flex items-center gap-3 py-2.5 min-h-[52px] border-b border-white/5 last:border-0">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold" style={{ border: `2px solid ${color}`, color, background: `${color}15` }}>
                          {p.name?.[0]?.toUpperCase() || "?"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm truncate">{p.name || "Student"}</div>
                          <div className="text-[0.68rem] text-slate-400">📍 {formatDist(dist)} away</div>
                        </div>
                        <span className="font-mono text-xs font-bold text-emerald-400">{formatDist(dist)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {/* ROUTE TAB */}
          {tab === "route" && <StopsList currentIdx={curStopIdx} />}

          {/* ALERTS TAB */}
          {tab === "alerts" && (
            alerts.length === 0 ? (
              <div className="text-center text-slate-500 py-8 text-sm">No alerts yet</div>
            ) : (
              alerts.map((a, i) => <AlertCard key={i} alert={a} />)
            )
          )}
        </div>
      </div>
    </div>
  );
}
