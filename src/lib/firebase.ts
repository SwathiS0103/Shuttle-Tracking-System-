import { initializeApp, getApps } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyApxi9up61GEr_7sT_o37wMHj1r2w7WuXE",
  authDomain: "shuttle-tracking-system-122f8.firebaseapp.com",
  databaseURL:
    "https://shuttle-tracking-system-122f8-default-rtdb.firebaseio.com",
  projectId: "shuttle-tracking-system-122f8",
  storageBucket: "shuttle-tracking-system-122f8.firebasestorage.app",
  messagingSenderId: "327927313486",
  appId: "1:327927313486:web:bfad27f53d1f87c58c3f1f",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getDatabase(app);
