"use client";

// Înregistrează service worker-ul (web/public/sw.js) doar în producție: în dev ar ține fișiere vechi.
import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
