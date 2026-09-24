"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Images, Loader2, SwitchCamera, Timer, X } from "lucide-react";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";

type Facing = "user" | "environment";
type Status = "starting" | "ready" | "denied" | "unavailable";

const DELAYS = [0, 3, 10] as const;
const FACING_KEY = "squad.camera.facing";
const GUTTER = 16;

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/**
 * Full-screen in-app camera. Frames come straight off `getUserMedia` into a canvas and are
 * handed back as an in-memory JPEG, so a photo taken here never touches the phone's gallery
 * or files. The camera is released on close, on capture and whenever the app is hidden.
 */
export function Camera({
  title,
  aspect,
  maxSide,
  guide,
  onClose,
  onCapture,
  onLibrary,
}: {
  title: string;
  /** Width over height of the viewfinder and the captured frame. */
  aspect: number;
  maxSide: number;
  /** Drawn over the whole viewfinder to line the shot up. Never part of the photo. */
  guide?: ReactNode;
  onClose: () => void;
  onCapture: (photo: File) => void;
  /** Pick from the phone's library instead. */
  onLibrary: () => void;
}) {
  const [facing, setFacing] = useState<Facing>(() => {
    try {
      return localStorage.getItem(FACING_KEY) === "user" ? "user" : "environment";
    } catch {
      return "environment";
    }
  });
  const [status, setStatus] = useState<Status>("starting");
  const [canFlip, setCanFlip] = useState(false);
  const [delay, setDelay] = useState<(typeof DELAYS)[number]>(0);
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  const visible = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
  const video = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Holds the camera only while the app is on screen: switching away turns the light off.
  useEffect(() => {
    if (!visible) return;
    let live = true;
    let stream: MediaStream | null = null;
    const el = video.current;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No camera API", "NotFoundError");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1920 },
        },
      });
      if (!live) return;
      if (el) {
        el.srcObject = stream;
        await el.play().catch(() => {});
      }
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      if (!live) return;
      setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1);
      setStatus("ready");
    })().catch((err: unknown) => {
      if (!live) return;
      const name = err instanceof DOMException ? err.name : "";
      setStatus(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
    });
    return () => {
      live = false;
      stream?.getTracks().forEach((t) => t.stop());
      if (el && el.srcObject === stream) el.srcObject = null;
    };
  }, [facing, visible]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => setStage({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      if (timer.current) clearInterval(timer.current);
    };
  }, [onClose]);

  function stopTimer() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setCount(null);
  }

  function flip() {
    stopTimer();
    const next: Facing = facing === "user" ? "environment" : "user";
    try {
      localStorage.setItem(FACING_KEY, next);
    } catch {}
    setStatus("starting");
    setFacing(next);
  }

  /** Crops the live frame to the viewfinder — what you saw is what you get, mirror included. */
  function shoot() {
    const el = video.current;
    const vw = el?.videoWidth ?? 0;
    const vh = el?.videoHeight ?? 0;
    if (!el || !vw || !vh) {
      setError(copy.camera.failed);
      return;
    }
    const sw = Math.min(vw, vh * aspect);
    const sh = sw / aspect;
    const scale = Math.min(1, maxSide / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError(copy.camera.failed);
      return;
    }
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(el, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        canvas.width = canvas.height = 0;
        if (!blob) {
          setError(copy.camera.failed);
          return;
        }
        onCapture(new File([blob], "camera.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.92,
    );
  }

  function shutter() {
    setError(null);
    if (count != null) {
      stopTimer();
      return;
    }
    if (delay === 0) {
      shoot();
      return;
    }
    let left: number = delay;
    setCount(left);
    timer.current = setInterval(() => {
      left -= 1;
      if (left > 0) {
        setCount(left);
        return;
      }
      stopTimer();
      shoot();
    }, 1000);
  }

  const fw = stage ? Math.max(0, Math.min(stage.w - GUTTER * 2, (stage.h - GUTTER * 2) * aspect)) : 0;
  const fh = fw / aspect;
  const blocked = status === "denied" || status === "unavailable";

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="camera-title" className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-ink text-white">
      <div className="pt-safe flex items-center justify-between px-3">
        <button type="button" onClick={onClose} aria-label="Close camera" className="flex size-10 items-center justify-center rounded-full active:bg-white/10">
          <X className="size-[22px]" strokeWidth={1.75} aria-hidden />
        </button>
        <h2 id="camera-title" className="text-[17px] font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => setDelay((d) => DELAYS[(DELAYS.indexOf(d) + 1) % DELAYS.length])}
          disabled={blocked || count != null}
          aria-label={`Self-timer: ${delay ? `${delay} seconds` : "off"}`}
          className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 text-[13px] font-semibold tabular-nums active:bg-white/10 disabled:opacity-50"
        >
          <Timer className="size-[22px]" strokeWidth={1.75} aria-hidden />
          {delay ? `${delay}s` : null}
        </button>
      </div>

      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        {/* Always mounted, so the stream has somewhere to go even before the stage is measured. */}
        <div
          className="absolute overflow-hidden rounded-[var(--radius-card)] bg-charcoal"
          style={
            stage && fw > 0
              ? {
                  left: (stage.w - fw) / 2,
                  top: (stage.h - fh) / 2,
                  width: fw,
                  height: fh,
                }
              : { display: "none" }
          }
        >
          <video
            ref={video}
            playsInline
            muted
            autoPlay
            aria-label="Camera preview"
            className={cn("size-full object-cover", facing === "user" && "-scale-x-100", status !== "ready" && "opacity-0")}
          />
          {status === "ready" && guide ? (
            <div aria-hidden className="pointer-events-none absolute inset-0 text-white/70 drop-shadow-[0_0_1px_rgb(0_0_0/0.6)]">
              {guide}
            </div>
          ) : null}
          {status === "starting" ? (
            <Loader2 className="absolute top-1/2 left-1/2 size-7 -translate-x-1/2 -translate-y-1/2 animate-spin" aria-label="Starting camera" />
          ) : null}
          {blocked ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6 text-center">
              <p role="alert" className="text-[15px]">
                {status === "denied" ? copy.camera.denied : copy.camera.unavailable}
              </p>
              <button type="button" onClick={onLibrary} className="flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-ink">
                <Images className="size-[18px]" strokeWidth={1.75} aria-hidden />
                Choose a photo
              </button>
            </div>
          ) : null}
          {count != null ? (
            <span aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-[96px] font-bold tabular-nums drop-shadow-lg">
              {count}
            </span>
          ) : null}
        </div>
      </div>

      <div className="pb-safe flex flex-col gap-4 px-6 pt-3">
        {error ? (
          <p role="alert" className="text-center text-sm">
            {error}
          </p>
        ) : (
          <p className="text-center text-[13px] text-white/70">{copy.camera.hint}</p>
        )}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onLibrary}
            aria-label="Choose from library"
            className="flex size-12 items-center justify-center rounded-full bg-white/10 active:bg-white/20"
          >
            <Images className="size-[22px]" strokeWidth={1.75} aria-hidden />
          </button>
          <button
            type="button"
            onClick={shutter}
            disabled={status !== "ready"}
            aria-label={count != null ? "Cancel timer" : "Take photo"}
            className="flex size-[76px] items-center justify-center rounded-full border-4 border-white disabled:opacity-40"
          >
            <span className={cn("rounded-full bg-white transition-all", count != null ? "size-7 rounded-md" : "size-[60px] active:size-[52px]")} />
          </button>
          <button
            type="button"
            onClick={flip}
            disabled={!canFlip || status !== "ready"}
            aria-label={facing === "user" ? "Use back camera" : "Use front camera"}
            className={cn("flex size-12 items-center justify-center rounded-full bg-white/10 active:bg-white/20 disabled:opacity-40", !canFlip && "invisible")}
          >
            <SwitchCamera className="size-[22px]" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
