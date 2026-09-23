"use client";

import { useSyncExternalStore } from "react";
import { Share, SquarePlus } from "lucide-react";

type Platform = "ios" | "android" | "other" | "installed";

function detect(): Platform {
  if (window.matchMedia("(display-mode: standalone)").matches) return "installed";
  if ((navigator as Navigator & { standalone?: boolean }).standalone) return "installed";
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

const subscribe = () => () => {};

/**
 * How to put Squad on the home screen. iOS has no install prompt, and on iOS push only works
 * once the app is installed — so this matters more there than anywhere.
 */
export function InstallHint({ compact }: { compact?: boolean }) {
  const platform = useSyncExternalStore(subscribe, detect, () => "installed" as Platform);
  if (platform === "installed" || platform === "other") return null;

  return (
    <div className={compact ? "text-sm text-ink-soft" : "rounded-[var(--radius-control)] bg-surface-2 px-4 py-3 text-sm text-ink-soft"}>
      {platform === "ios" ? (
        <p className="leading-relaxed">
          Install on iPhone: open in Safari, tap <Share className="inline size-4 align-[-3px]" aria-label="Share" /> Share,
          then <SquarePlus className="inline size-4 align-[-3px]" aria-hidden /> <span className="font-medium text-ink">Add to Home Screen</span>.
        </p>
      ) : (
        <p className="leading-relaxed">
          Install on Android: tap the ⋮ menu in Chrome, then <span className="font-medium text-ink">Add to Home screen</span> or{" "}
          <span className="font-medium text-ink">Install app</span>.
        </p>
      )}
    </div>
  );
}
