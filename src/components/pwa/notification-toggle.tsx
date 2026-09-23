"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/push/actions";
import { cn } from "@/lib/cn";

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type State = "loading" | "unsupported" | "needs-install" | "off" | "on" | "blocked";

/**
 * Per device. On iPhone, web push exists only for an app added to the home screen, so this
 * says so instead of offering a switch that cannot work.
 */
export function NotificationToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      let next: State;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !key) {
        next = ios && !standalone ? "needs-install" : "unsupported";
      } else if (Notification.permission === "denied") {
        next = "blocked";
      } else {
        const reg = await navigator.serviceWorker.ready;
        next = (await reg.pushManager.getSubscription()) ? "on" : "off";
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  async function toggle() {
    setBusy(true);
    setNote(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      if (state === "on") {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await removePushSubscription(sub.endpoint);
          await sub.unsubscribe();
        }
        setState("off");
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "blocked" : "off");
          return;
        }
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(key!) });
        await savePushSubscription(sub.toJSON());
        setState("on");
        const res = await sendTestPush();
        if (!res.ok) setNote("Turned on, but the test notification didn't arrive. It may take a minute.");
      }
    } catch {
      setNote("Couldn't change notifications on this device. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const hint: Record<State, string> = {
    loading: "Checking this device…",
    unsupported: "This browser can't receive notifications.",
    "needs-install": "On iPhone, add squad. to your Home Screen first — then turn these on from the app.",
    blocked: "Notifications are blocked. Allow them for this site in your phone's settings.",
    off: "Sunday reminders, and a ping when the squad checks in or reacts.",
    on: "On for this device.",
  };

  const canToggle = state === "on" || state === "off";
  return (
    <div className="flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4">
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", state === "on" ? "bg-mint text-brand-deep" : "bg-surface-2 text-ink-soft")}>
        {state === "on" ? <Bell className="size-5" aria-hidden /> : <BellOff className="size-5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">Notifications</p>
        <p className="text-sm text-ink-soft">{note ?? hint[state]}</p>
      </div>
      {canToggle ? (
        <button
          role="switch"
          aria-checked={state === "on"}
          aria-label="Notifications"
          disabled={busy}
          onClick={toggle}
          className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50", state === "on" ? "bg-brand" : "bg-line")}
        >
          <span aria-hidden className={cn("absolute top-0.5 left-0 size-6 rounded-full bg-white shadow transition-transform motion-reduce:transition-none", state === "on" ? "translate-x-[22px]" : "translate-x-0.5")} />
        </button>
      ) : null}
    </div>
  );
}
