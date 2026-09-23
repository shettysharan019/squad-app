"use client";

import { useEffect } from "react";

/** Registers `public/sw.js` once. Push subscription lives in `NotificationToggle`. */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
