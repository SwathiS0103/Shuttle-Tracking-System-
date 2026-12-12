// ====== TYPES ======
export interface ShuttleData {
  name: string;
  lat: number;
  lng: number;
  speed: number;
  accuracy: number;
  occupancy: number;
  maxCap: number;
  currentStop: string;
  curStopIdx: number;
  ts: number;
  online: boolean;
}

export interface PassengerData {
  name: string;
  lat: number;
  lng: number;
  following: string | null;
  ts: number;
}

export interface AlertData {
  type: "danger" | "warn" | "info" | "ok";
  icon: string;
  title: string;
  desc: string;
  time: number;
}

export interface PaymentRecord {
  studentName: string;
  amount: string;
  ts: number;
}

// ====== STOPS ======
export const STOPS = [
  { name: "Main Gate", lat: 12.9692, lng: 79.1559 },
  { name: "Technology Tower", lat: 12.971, lng: 79.1585 },
  { name: "Men's Hostel", lat: 12.9725, lng: 79.1545 },
  { name: "Academic Block", lat: 12.974, lng: 79.157 },
  { name: "Library", lat: 12.9718, lng: 79.161 },
  { name: "Food Court", lat: 12.97, lng: 79.16 },
  { name: "Sports Complex", lat: 12.968, lng: 79.158 },
  { name: "Women's Hostel", lat: 12.9695, lng: 79.154 },
];

export const PASSENGER_COLORS = [
  "#f472b6", "#a78bfa", "#fb923c", "#38bdf8", "#34d399",
  "#fbbf24", "#f87171", "#67e8f9", "#c084fc", "#86efac",
];

// ====== UTILS ======
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function nearestStop(lat: number, lng: number): number {
  let min = Infinity, idx = 0;
  STOPS.forEach((s, i) => {
    const d = haversine(lat, lng, s.lat, s.lng);
    if (d < min) { min = d; idx = i; }
  });
  return idx;
}

export function formatDist(km: number): string {
  return km < 1 ? `${(km * 1000).toFixed(0)}m` : `${km.toFixed(2)}km`;
}

export function formatEta(distKm: number, speedKmh: number): string {
  const avg = Math.max(speedKmh, 15);
  const eta = (distKm / avg) * 60;
  if (eta < 1) return "<1 min";
  if (eta > 60) return `${Math.floor(eta / 60)}h ${Math.ceil(eta % 60)}m`;
  return `${Math.ceil(eta)} min`;
}

export function occStatus(occ: number, max: number) {
  const pct = max ? (occ / max) * 100 : 0;
  if (pct >= 100) return { cls: "full", color: "#f87171", label: "BUS FULL", emoji: "🚫" };
  if (pct >= 85) return { cls: "busy", color: "#fb923c", label: `${Math.round(pct)}%`, emoji: "🚌" };
  if (pct >= 50) return { cls: "mid", color: "#fbbf24", label: `${Math.round(pct)}%`, emoji: "🚌" };
  return { cls: "ok", color: "#00e5a0", label: "Available", emoji: "🚌" };
}

export function generateId(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "_") + "_" + Date.now().toString(36);
}
