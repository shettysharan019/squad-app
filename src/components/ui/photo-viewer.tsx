"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { IconButton } from "./primitives";
import { cn } from "@/lib/cn";

/**
 * Full-screen photo, swipe or arrow between poses. Photos must be `/api/photos/<id>` URLs;
 * `pose` is the label beside the title ("front", "goal").
 */
export function PhotoViewer({
  photos,
  index,
  onIndex,
  onClose,
  title,
}: {
  photos: { id: string; url: string; pose: string }[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  title: string;
}) {
  const [touchX, setTouchX] = useState<number | null>(null);
  const p = photos[index];
  return (
    <div role="dialog" aria-modal="true" aria-label={`${title}, ${p.pose} photo`} className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-ink">
      <div className="pt-safe flex items-center justify-between px-3 text-white">
        <span className="px-2 text-[15px] capitalize">
          {title} · {p.pose}
        </span>
        <IconButton label="Close" onClick={onClose} className="text-white active:bg-white/10">
          <X className="size-6" />
        </IconButton>
      </div>
      <div
        className="relative flex flex-1 items-center justify-center"
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX == null) return;
          const dx = e.changedTouches[0].clientX - touchX;
          if (dx < -40 && index < photos.length - 1) onIndex(index + 1);
          if (dx > 40 && index > 0) onIndex(index - 1);
          setTouchX(null);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
        <img src={p.url} alt="" className="max-h-full max-w-full object-contain" />
        {index > 0 ? (
          <IconButton label="Previous photo" onClick={() => onIndex(index - 1)} className="absolute left-2 bg-white/10 text-white">
            <ChevronLeft className="size-6" />
          </IconButton>
        ) : null}
        {index < photos.length - 1 ? (
          <IconButton label="Next photo" onClick={() => onIndex(index + 1)} className="absolute right-2 bg-white/10 text-white">
            <ChevronRight className="size-6" />
          </IconButton>
        ) : null}
      </div>
      <div className="pb-safe flex justify-center gap-1.5 py-4" aria-hidden>
        {photos.map((x, i) => (
          <span key={x.id} className={cn("size-1.5 rounded-full", i === index ? "bg-white" : "bg-white/30")} />
        ))}
      </div>
    </div>
  );
}
