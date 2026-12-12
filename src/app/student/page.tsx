"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { db } from "@/lib/firebase";
import { ref, update, onValue, onDisconnect, remove, push, set } from "firebase/database";
import { haversine, formatDist, formatEta, occStatus, type ShuttleData, type AlertData } from "@/lib/utils";
import OccupancyBar from "@/components/OccupancyBar";
import StopsList from "@/components/StopsList";
import AlertCard from "@/components/AlertCard";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

export default function StudentPage() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [userId, setUserId] = useState("");
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);
  const [shuttles, setShuttles] = useState<Record<string, ShuttleData>>({});
  const [followingId, setFollowingId] = useState<string | null>(null);
  const [alerts] = useState<AlertData[]>([]);
  const [tab, setTab] = useState("shuttles");
  const [gpsStatus, setGpsStatus] = useState<"wait" | "on" | "off">("wait");
  const [gpsText, setGpsText] = useState("Getting your location...");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentStep, setPaymentStep] = useState<"amount" | "showQR" | "success">("amount");
  const [paidAmount, setPaidAmount] = useState("");
  const [paidDriverName, setPaidDriverName] = useState("");

  const watchRef = useRef<number | null>(null);
  const prevPosRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    const n = sessionStorage.getItem("shuttle_user_name");
    const id = sessionStorage.getItem("shuttle_user_id");
    if (!n || !id) { router.push("/"); return; }
    setUserName(n);
    setUserId(id);
  }, [router]);

  // Start GPS
  useEffect(() => {
    if (!userId || !navigator.geolocation) return;

    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        if (prevPosRef.current) {
          const m = haversine(prevPosRef.current.lat, prevPosRef.current.lng, lat, lng) * 1000;
          if (m < 2) return;
        }
        prevPosRef.current = { lat, lng };
        setMyPos({ lat, lng });
        setGpsStatus("on");
        setGpsText("Your location is live");

        const passRef = ref(db, `passengers/${userId}`);
        onDisconnect(passRef).remove();
        update(passRef, { name: sessionStorage.getItem("shuttle_user_name"), lat, lng, following: null, ts: Date.now() });
      },
      (err) => { setGpsStatus("off"); setGpsText("GPS Error: " + err.message); },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );

    return () => { if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current); };
  }, [userId]);

  // Update following in Firebase when it changes
  useEffect(() => {
    if (userId) {
      update(ref(db, `passengers/${userId}`), { following: followingId });
    }
  }, [followingId, userId]);

  // Listen for shuttles
  useEffect(() => {
    const shuttleRef = ref(db, "shuttles");
    const unsub = onValue(shuttleRef, (snap) => {
      const data = (snap.val() || {}) as Record<string, ShuttleData>;
      setShuttles(data);
    });
    return () => unsub();
  }, []);

  function followShuttle(id: string) {
    setFollowingId(id);
    setTab("tracking");
  }

  function unfollow() {
    setFollowingId(null);
    setTab("shuttles");
  }

  function openPaymentModal() {
    setPaymentAmount("");
    setPaymentStep("amount");
    setPaidAmount("");
    setPaidDriverName("");
    setPaymentModalOpen(true);
  }

  function goToPayStep() {
    const amount = paymentAmount.trim();
    const num = parseFloat(amount);
    if (!amount || Number.isNaN(num) || num <= 0 || !followingId) return;
    setPaymentStep("showQR");
  }

  function submitPayment() {
    const amount = paymentAmount.trim();
    if (!amount || !followingId) return;
    const num = parseFloat(amount);
    if (Number.isNaN(num) || num <= 0) return;
    const driverName = shuttles[followingId]?.name || "Driver";
    const paymentsRef = ref(db, `payments/${followingId}`);
    const newRef = push(paymentsRef);
    set(newRef, { studentName: userName, amount: amount, ts: Date.now() });
    setPaidAmount(amount);
    setPaidDriverName(driverName);
    setPaymentStep("success");
  }

  function closePaymentModal() {
    setPaymentModalOpen(false);
    setPaymentAmount("");
    setPaymentStep("amount");
    setPaidAmount("");
    setPaidDriverName("");
  }

  function cleanup() {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    if (userId) remove(ref(db, `passengers/${userId}`));
    router.push("/");
  }

  const onlineShuttles = Object.entries(shuttles)
    .filter(([, s]) => s.online)
    .sort((a, b) => {
      if (!myPos) return 0;
      return haversine(myPos.lat, myPos.lng, a[1].lat, a[1].lng) - haversine(myPos.lat, myPos.lng, b[1].lat, b[1].lng);
    });

  const followed = followingId ? shuttles[followingId] : null;
  const followDist = followed && myPos ? haversine(myPos.lat, myPos.lng, followed.lat, followed.lng) : 0;
  const followEta = followed ? formatEta(followDist, followed.speed || 0) : "--";
  const followStopIdx = followed?.curStopIdx || 0;

  const tabs = [
    { id: "shuttles", label: `🚐 Shuttles (${onlineShuttles.length})` },
    { id: "tracking", label: "📍 Tracking" },
    { id: "stops", label: "🗺️ Stops" },
    { id: "alerts", label: "🔔 Alerts" },
  ];

  return (
    <div className="h-[100dvh] flex flex-col bg-[#06080f] text-white overflow-hidden">
      {/* Topbar */}
      <div className="flex items-center justify-between px-3 py-2 min-h-[44px] bg-[#0d1117] border-b border-[#1c2333] z-50 safe-top safe-x" style={{ paddingTop: "max(0.5rem, var(--safe-top))" }}>
        <button onClick={cleanup} className="text-xs border border-[#1c2333] px-3 py-2 rounded-md hover:border-sky-400 transition-colors min-h-[44px] flex items-center touch-manipulation">
          ← Exit
        </button>
        <span className="font-mono text-xs font-semibold text-sky-400 truncate max-w-[40%]">🎓 {userName}</span>
        <div className="flex items-center gap-1.5 text-[0.68rem] font-semibold px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 min-h-[28px]">
          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${onlineShuttles.length > 0 ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />
          {onlineShuttles.length > 0 ? `${onlineShuttles.length} Online` : "No Shuttles"}
        </div>
      </div>

      {/* Map */}
      <MapView
        myPos={myPos}
        myType="student"
        myName={userName}
        shuttles={shuttles}
        followingId={followingId}
      />

      {/* Panel */}
      <div className="bg-[#0d1117] border-t border-[#1c2333] z-50 max-h-[50dvh] min-h-[180px] overflow-y-auto safe-bottom" style={{ paddingBottom: "max(0.75rem, var(--safe-bottom))" }}>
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
          {/* SHUTTLES TAB */}
          {tab === "shuttles" && (
            <>
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#151b25] rounded-lg mb-2 text-xs">
                <div className={`w-2 h-2 rounded-full ${gpsStatus === "on" ? "bg-emerald-400" : gpsStatus === "off" ? "bg-red-400" : "bg-orange-400 animate-pulse"}`} />
                <span className="text-slate-300">{gpsText}</span>
              </div>

              {followingId && followed && (
                <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2 mb-3 text-sm">
                  <span>Following: <strong className="text-emerald-400">{followed.name}</strong></span>
                  <button onClick={unfollow} className="text-xs border border-[#1c2333] text-slate-400 px-2 py-0.5 rounded hover:border-red-400 hover:text-red-400 transition-colors">
                    Unfollow
                  </button>
                </div>
              )}

              <div className="bg-[#151b25] rounded-xl p-3 border border-[#1c2333]">
                <h4 className="text-[0.7rem] text-slate-400 uppercase tracking-wide font-semibold mb-2">Available Shuttles</h4>
                {onlineShuttles.length === 0 ? (
                  <div className="text-center text-slate-500 py-6 text-sm">No shuttles online right now</div>
                ) : (
                  <ul className="space-y-0">
                    {onlineShuttles.map(([id, s]) => {
                      const dist = myPos ? haversine(myPos.lat, myPos.lng, s.lat, s.lng) : 0;
                      const eta = formatEta(dist, s.speed || 0);
                      const st = occStatus(s.occupancy || 0, s.maxCap || 40);
                      const isFollow = followingId === id;
                      return (
                        <li
                          key={id}
                          onClick={() => followShuttle(id)}
                          className={`flex items-center gap-3 py-3 min-h-[52px] border-b border-white/5 last:border-0 cursor-pointer transition-colors rounded-lg px-2 touch-manipulation active:bg-white/5 ${
                            isFollow ? "bg-emerald-500/10" : "hover:bg-white/3"
                          }`}
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${isFollow ? "bg-emerald-500/15 border-2 border-emerald-400" : "bg-emerald-500/10 border-2 border-[#1c2333]"}`}>
                            🚐
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm truncate">
                              {s.name || "Shuttle"} {isFollow && <span className="text-emerald-400">✓</span>}
                            </div>
                            <div className="flex gap-3 text-[0.65rem] text-slate-400 mt-0.5">
                              <span>📍 {formatDist(dist)}</span>
                              <span>👥 {s.occupancy || 0}/{s.maxCap || 40}</span>
                              <span>🏎 {s.speed || 0} km/h</span>
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="font-mono text-xs font-bold text-emerald-400">{eta}</div>
                            <div className="text-[0.6rem] mt-0.5" style={{ color: st.color }}>{st.label}</div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}

          {/* TRACKING TAB */}
          {tab === "tracking" && (
            <>
              {!followingId ? (
                <div className="text-center text-slate-500 py-8 text-sm">Select a shuttle from the Shuttles tab to track</div>
              ) : followed ? (
                <>
                  <div className="grid grid-cols-3 gap-1.5 mb-2">
                    <div className="bg-[#151b25] rounded-lg p-2 text-center">
                      <div className="text-[0.5rem] uppercase tracking-wide text-slate-500">ETA</div>
                      <div className="font-mono text-lg font-bold text-emerald-400">{followEta}</div>
                    </div>
                    <div className="bg-[#151b25] rounded-lg p-2 text-center">
                      <div className="text-[0.5rem] uppercase tracking-wide text-slate-500">Distance</div>
                      <div className="font-mono text-lg font-bold text-sky-400">{formatDist(followDist)}</div>
                    </div>
                    <div className="bg-[#151b25] rounded-lg p-2 text-center">
                      <div className="text-[0.5rem] uppercase tracking-wide text-slate-500">Speed</div>
                      <div className="font-mono text-lg font-bold text-orange-400">{followed.speed || 0} <span className="text-[0.6rem]">km/h</span></div>
                    </div>
                  </div>

                  <OccupancyBar occupancy={followed.occupancy || 0} maxCap={followed.maxCap || 40} />

                  <div className="flex gap-3 justify-center mt-2 text-[0.65rem] text-slate-400">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white inline-block" /> Shuttle</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-white inline-block" /> You</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-400 border border-white inline-block" /> Stops</span>
                  </div>

                  <div className="text-center mt-2 text-[0.68rem] text-slate-500">
                    {followed.currentStop ? `Near: ${followed.currentStop}` : "Tracking..."}
                    {followed.ts ? ` · ${new Date(followed.ts).toLocaleTimeString()}` : ""}
                  </div>

                  {/* Pay for ride - only when shuttle is connected */}
                  <div className="mt-3 pt-3 border-t border-white/5">
                    <button
                      onClick={openPaymentModal}
                      className="w-full py-2.5 rounded-xl font-semibold text-sm bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
                    >
                      💳 Pay for ride
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center text-slate-500 py-8 text-sm">Shuttle went offline</div>
              )}
            </>
          )}

          {/* STOPS TAB */}
          {tab === "stops" && <StopsList currentIdx={followStopIdx} />}

          {/* ALERTS TAB */}
          {tab === "alerts" && (
            alerts.length === 0 ? (
              <div className="text-center text-slate-500 py-8 text-sm">No alerts yet — follow a shuttle to get updates</div>
            ) : (
              alerts.map((a, i) => <AlertCard key={i} alert={a} />)
            )
          )}
        </div>
      </div>

      {/* Payment modal - only when shuttle connected */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 p-4" style={{ paddingBottom: "max(1rem, var(--safe-bottom))" }} onClick={paymentStep === "amount" ? closePaymentModal : undefined}>
          <div className="bg-[#0d1117] border border-[#1c2333] rounded-2xl w-full max-w-sm shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Step 1: Enter amount + Pay */}
            {paymentStep === "amount" && (
              <div className="p-4 safe-bottom">
                <h3 className="text-base font-semibold text-white mb-1">Pay for ride</h3>
                <p className="text-[0.7rem] text-slate-400 mb-3">Enter amount and tap Pay to see QR</p>
                <label className="block text-[0.7rem] text-slate-400 mb-1.5">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="20"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-3 rounded-xl bg-[#151b25] border border-[#1c2333] text-white text-base placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none mb-4 min-h-[44px]"
                />
                <div className="flex gap-2 mb-4">
                  <button
                    onClick={closePaymentModal}
                    className="flex-1 py-3 min-h-[44px] rounded-xl border border-[#1c2333] text-slate-400 text-sm font-medium hover:border-slate-500 hover:text-white transition-colors touch-manipulation"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={goToPayStep}
                    disabled={!paymentAmount.trim() || parseFloat(paymentAmount.trim()) <= 0}
                    className="flex-1 py-3 min-h-[44px] rounded-xl bg-emerald-500 text-[#06080f] text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors touch-manipulation"
                  >
                    Pay
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: QR + Paid */}
            {paymentStep === "showQR" && (
              <div className="p-4 safe-bottom">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-semibold text-white">Complete payment</h3>
                  <button onClick={() => setPaymentStep("amount")} className="text-slate-400 hover:text-white text-xs">← Back</button>
                </div>
                <p className="text-[0.7rem] text-slate-400 mb-3">Scan QR or confirm below after paying</p>
                <div className="flex justify-center mb-4">
                  <div className="rounded-2xl bg-white p-3 inline-block">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(`shuttle-pay:${followingId}:${paymentAmount}:${userName}`)}`}
                      alt="Payment QR"
                      width={160}
                      height={160}
                      className="rounded-lg"
                    />
                  </div>
                </div>
                <div className="bg-[#151b25] rounded-xl px-3 py-2 mb-4 text-center">
                  <span className="text-slate-400 text-[0.7rem]">Amount </span>
                  <span className="font-mono font-bold text-emerald-400 text-lg">₹{paymentAmount}</span>
                </div>
                <div className="flex gap-2 mb-4">
                  <button
                    onClick={() => setPaymentStep("amount")}
                    className="flex-1 py-3 min-h-[44px] rounded-xl border border-[#1c2333] text-slate-400 text-sm font-medium hover:border-slate-500 hover:text-white transition-colors touch-manipulation"
                  >
                    Back
                  </button>
                  <button
                    onClick={submitPayment}
                    className="flex-1 py-3 min-h-[44px] rounded-xl bg-emerald-500 text-[#06080f] text-sm font-semibold hover:bg-emerald-400 transition-colors touch-manipulation"
                  >
                    Paid
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Success */}
            {paymentStep === "success" && (
              <div className="p-6 text-center safe-bottom">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mx-auto mb-4 text-3xl">
                  ✓
                </div>
                <h3 className="text-lg font-bold text-white mb-1">Payment successful</h3>
                <p className="text-slate-400 text-sm mb-4">Amount paid to driver</p>
                <div className="bg-[#151b25] rounded-xl p-4 mb-5 border border-emerald-500/20">
                  <p className="text-[0.75rem] text-slate-400 uppercase tracking-wide mb-0.5">Paid to</p>
                  <p className="font-semibold text-white text-lg">{paidDriverName}</p>
                  <p className="font-mono text-2xl font-bold text-emerald-400 mt-1">₹{paidAmount}</p>
                </div>
                <button
                  onClick={closePaymentModal}
                  className="w-full py-3 min-h-[44px] rounded-xl bg-emerald-500 text-[#06080f] text-sm font-semibold hover:bg-emerald-400 transition-colors touch-manipulation"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
