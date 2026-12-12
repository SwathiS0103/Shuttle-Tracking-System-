"use client";

import { useEffect, useRef, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { STOPS, occStatus } from "@/lib/utils";
import type { ShuttleData, PassengerData } from "@/lib/utils";

interface MapProps {
  myPos: { lat: number; lng: number } | null;
  myType: "shuttle" | "student";
  myName: string;
  shuttles?: Record<string, ShuttleData>;
  passengers?: Record<string, PassengerData>;
  followingId?: string | null;
  occupancy?: number;
  maxCap?: number;
  colors?: string[];
}

export default function MapView({
  myPos, myType, myName, shuttles = {}, passengers = {},
  followingId = null, occupancy = 0, maxCap = 40, colors = [],
}: MapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const myMarkerRef = useRef<L.Marker | null>(null);
  const shuttleMarkersRef = useRef<Record<string, L.Marker>>({});
  const passengerMarkersRef = useRef<Record<string, L.Marker>>({});
  const stopMarkersRef = useRef<L.Marker[]>([]);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const hasFitRef = useRef(false);

  // Init map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: false }).setView([12.971, 79.1575], 16);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OSM" }).addTo(map);
    L.control.zoom({ position: "topright" }).addTo(map);

    // Add stop markers
    STOPS.forEach((s) => {
      const ic = L.divIcon({ className: "", html: `<div style="width:12px;height:12px;background:#fb923c;border:2px solid #fff;border-radius:50%;box-shadow:0 0 6px rgba(251,146,60,0.3)"></div>`, iconSize: [12, 12], iconAnchor: [6, 6] });
      const m = L.marker([s.lat, s.lng], { icon: ic }).addTo(map);
      m.bindTooltip(s.name, { permanent: false, direction: "top", offset: [0, -8] });
      stopMarkersRef.current.push(m);
    });

    mapRef.current = map;

    navigator.geolocation.getCurrentPosition(
      (pos) => map.setView([pos.coords.latitude, pos.coords.longitude], 16),
      () => {},
      { enableHighAccuracy: true }
    );

    return () => { map.remove(); mapRef.current = null; };
  }, []);

  const makeShuttleIcon = useCallback((name: string, occ: number, mc: number) => {
    const st = occStatus(occ, mc);
    const borderColor = st.color;
    const bgPulse = st.cls === "full" ? "animation:pulse 1s infinite;" : "";
    const labelBg = st.color;
    const labelText = st.cls === "full" ? "🚫 BUS FULL" : `${name} · ${st.label}`;
    const html = `
      <div style="position:relative;width:40px;height:50px">
        <div style="width:40px;height:40px;background:#06080f;border:2px solid ${borderColor};border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 18px ${borderColor}40;${bgPulse}">${st.emoji}</div>
        <div style="position:absolute;bottom:-16px;left:50%;transform:translateX(-50%);background:${labelBg};color:#06080f;padding:1px 6px;border-radius:4px;font-size:7px;font-family:monospace;font-weight:700;white-space:nowrap">${labelText}</div>
      </div>
      <style>@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}</style>`;
    return L.divIcon({ className: "", html, iconSize: [40, 50], iconAnchor: [20, 25] });
  }, []);

  // Update my marker
  useEffect(() => {
    if (!mapRef.current || !myPos) return;
    const map = mapRef.current;

    if (myType === "shuttle") {
      const ic = makeShuttleIcon(myName, occupancy, maxCap);
      if (!myMarkerRef.current) {
        myMarkerRef.current = L.marker([myPos.lat, myPos.lng], { icon: ic, zIndexOffset: 1000 }).addTo(map);
      } else {
        myMarkerRef.current.setLatLng([myPos.lat, myPos.lng]);
        myMarkerRef.current.setIcon(ic);
      }
    } else {
      const html = `<div style="width:36px;height:36px;background:#06080f;border:2px solid #38bdf8;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 0 12px rgba(56,189,248,0.3)">🧑‍🎓</div>`;
      const ic = L.divIcon({ className: "", html, iconSize: [36, 36], iconAnchor: [18, 18] });
      if (!myMarkerRef.current) {
        myMarkerRef.current = L.marker([myPos.lat, myPos.lng], { icon: ic, zIndexOffset: 900 }).addTo(map);
      } else {
        myMarkerRef.current.setLatLng([myPos.lat, myPos.lng]);
      }
    }
    map.panTo([myPos.lat, myPos.lng]);
  }, [myPos, myType, myName, occupancy, maxCap, makeShuttleIcon]);

  // Update shuttle markers (student view)
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const existing = shuttleMarkersRef.current;

    // Remove old
    Object.keys(existing).forEach((id) => {
      if (!shuttles[id]) { existing[id].remove(); delete existing[id]; }
    });

    // Add/update
    Object.entries(shuttles).forEach(([id, s]) => {
      if (!s.online) return;
      const ic = makeShuttleIcon(s.name, s.occupancy, s.maxCap);
      if (existing[id]) {
        existing[id].setLatLng([s.lat, s.lng]);
        existing[id].setIcon(ic);
      } else {
        existing[id] = L.marker([s.lat, s.lng], { icon: ic, zIndexOffset: 1000 }).addTo(map);
      }
    });

    // Live link: student position → selected bus (student view only)
    if (followingId && shuttles[followingId] && myPos && myType === "student") {
      const s = shuttles[followingId];
      const pts: L.LatLngExpression[] = [[myPos.lat, myPos.lng], [s.lat, s.lng]];
      if (!routeLineRef.current) {
        routeLineRef.current = L.polyline(pts, {
          color: "#00e5a0",
          weight: 4,
          opacity: 0.85,
          dashArray: "8 6",
        }).addTo(map);
      } else {
        routeLineRef.current.setLatLngs(pts);
      }
      if (!hasFitRef.current) {
        map.fitBounds(L.latLngBounds(pts as [number, number][]), { padding: [60, 60], maxZoom: 17 });
        hasFitRef.current = true;
      }
    } else {
      if (routeLineRef.current) { routeLineRef.current.remove(); routeLineRef.current = null; }
      hasFitRef.current = false;
    }
  }, [shuttles, followingId, myPos, myType, makeShuttleIcon]);

  // Update passenger markers (driver view)
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const existing = passengerMarkersRef.current;

    Object.keys(existing).forEach((id) => {
      if (!passengers[id]) { existing[id].remove(); delete existing[id]; }
    });

    Object.entries(passengers).forEach(([id, p], i) => {
      const color = colors[i % colors.length] || "#a78bfa";
      const html = `<div style="width:30px;height:30px;border-radius:10px;border:2px solid ${color};box-shadow:0 0 8px ${color}40;display:flex;align-items:center;justify-content:center;font-size:16px;background:#06080f">🙋</div>`;
      const ic = L.divIcon({ className: "", html, iconSize: [30, 30], iconAnchor: [15, 15] });
      if (existing[id]) {
        existing[id].setLatLng([p.lat, p.lng]);
        existing[id].setIcon(ic);
      } else {
        existing[id] = L.marker([p.lat, p.lng], { icon: ic, zIndexOffset: 800 }).addTo(map);
        existing[id].bindTooltip(p.name || "Student", { permanent: false, direction: "top", offset: [0, -8] });
      }
    });
  }, [passengers, colors]);

  return (
    <div
      ref={containerRef}
      className="flex-1"
    />
  );
}
