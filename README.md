# ShuttleSync — Campus Shuttle Tracking System

**ShuttleSync** is a real-time campus shuttle GPS tracking web application (built for the **VIT Yantra Hackathon**) with dedicated **Driver** and **Student** dashboards, powered by Next.js (App Router), Firebase Realtime Database, Tailwind CSS, and Leaflet maps.

---

## Features

### Landing Page (`/`)
- Name-based session entry (`shuttle_user_name` and generated `shuttle_user_id` stored in `sessionStorage`).
- Role selection cards to enter either the **Driver** or **Student** view.

### Driver Dashboard (`/driver`)
- **Live GPS Broadcasting:** Streams real-time coordinates, speed (`km/h`), and GPS accuracy to Firebase Realtime Database (`shuttles/<userId>`), with automatic cleanup via `onDisconnect().remove()`.
- **Automatic Stop Detection:** Computes the nearest campus stop from the driver's live coordinates across 8 campus stops.
- **Occupancy Management:** Tracks current passenger occupancy against a 40-seat shuttle capacity (`OccupancyBar`).
- **Live Passenger Visibility:** Listens to `passengers/` and displays students currently following the driver's shuttle.
- **Safety & Payment Alerts:** Triggers overspeeding alerts when speed exceeds `40 km/h` and displays real-time fare payment notifications from `payments/<userId>` (`AlertCard`).

### Student Dashboard (`/student`)
- **Interactive Campus Map (`MapView`):** Renders OpenStreetMap tiles via Leaflet with shuttle markers, stop markers, route polyline, and the student's live GPS location.
- **Nearest Shuttle Discovery & ETA:** Lists online shuttles sorted by Haversine distance, showing live distance, estimated time of arrival (`formatEta`), and occupancy status.
- **Shuttle Following:** Allows students to follow/unfollow a specific shuttle (synced to `passengers/<userId>/following`) and inspect upcoming stop ETAs (`StopsList`).
- **Fare Payment Flow:** Built-in payment modal (amount input, QR step, and confirmation) that records transactions under `payments/<shuttleId>`.

---

## Campus Stops

1. Main Gate
2. Technology Tower
3. Men's Hostel
4. Academic Block
5. Library
6. Food Court
7. Sports Complex
8. Women's Hostel

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router), React 18, TypeScript |
| Styling | Tailwind CSS v3, Google Fonts (`Outfit`, `JetBrains Mono`) |
| Realtime Backend | Firebase Realtime Database (`shuttles`, `passengers`, `payments`) |
| Maps & Geolocation | Leaflet, OpenStreetMap tiles, Browser Geolocation API |

---

## Firebase Realtime Database Structure

```text
├── shuttles/
│   └── <shuttleId>/        # name, lat, lng, speed, accuracy, occupancy, maxCap, currentStop, curStopIdx, ts, online
├── passengers/
│   └── <passengerId>/      # name, lat, lng, following, ts
└── payments/
    └── <shuttleId>/
        └── <paymentId>/    # studentName, amount, ts
```

---

## Project Structure

```text
├── src/
│   ├── app/
│   │   ├── favicon.ico
│   │   ├── globals.css     # Tailwind directives, safe-area & Leaflet overrides
│   │   ├── layout.tsx      # Metadata, viewport & Google Fonts
│   │   ├── page.tsx        # Landing page & role selector
│   │   ├── driver/
│   │   │   └── page.tsx    # Driver live GPS & occupancy dashboard
│   │   └── student/
│   │       └── page.tsx    # Student live map, ETA & payment view
│   ├── components/
│   │   ├── AlertCard.tsx   # Danger / warn / info / ok alert cards
│   │   ├── MapView.tsx     # Leaflet map with shuttles, stops & passengers
│   │   ├── OccupancyBar.tsx# Color-coded occupancy progress bar
│   │   └── StopsList.tsx   # Campus stop list with live ETAs
│   └── lib/
│       ├── firebase.ts     # Firebase app & Realtime Database init
│       └── utils.ts        # Types, stops data, Haversine & ETA helpers
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

---

## Getting Started

### Prerequisites
- Node.js 18+ and npm

### Installation & Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), enter your name, and choose **Driver** (`/driver`) or **Student** (`/student`).

### Production Build

```bash
npm run build
npm start
```

> **Firebase Note:** Update the Firebase config in `src/lib/firebase.ts` if you want to connect your own Firebase Realtime Database project.

---

## Author

- **SwathiS0103** — swathishanth.01@gmail.com
