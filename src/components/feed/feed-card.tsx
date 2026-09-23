"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { FeedItem } from "@/lib/checkins/queries";
import { toggleReaction } from "@/lib/checkins/actions";
import { Avatar } from "@/components/ui/avatar";
import { IconButton } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

type Reaction = FeedItem["reactions"][number];

export function FeedCard({ item, you }: { item: FeedItem; you: boolean }) {
  const [viewer, setViewer] = useState<number | null>(null);
  const [, start] = useTransition();
  const [reactions, flip] = useOptimistic(item.reactions, (state: Reaction[], emoji: string) =>
    state.map((r) => (r.emoji === emoji ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : r)),
  );
  const delta = item.weightKg != null && item.previousWeightKg != null ? item.weightKg - item.previousWeightKg : null;

  return (
    <article className="rounded-[var(--radius-card)] bg-surface p-4">
      <header className="flex items-center gap-3">
        <Avatar name={item.name} src={item.avatar} you={you} size={40} />
        <div className="min-w-0 flex-1">
          <Link href={you ? "/progress" : `/squad/member/${item.userId}`} className="block truncate text-[15px] font-semibold">
            {you ? "You" : item.name}
          </Link>
          {item.weightKg != null ? (
            <p className="text-sm text-ink-soft tabular-nums">
              {item.weightKg} kg
              {delta != null && delta !== 0 ? ` · ${delta > 0 ? "+" : ""}${delta.toFixed(1)} vs last week` : ""}
            </p>
          ) : null}
        </div>
      </header>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {item.photos.map((p, i) => (
          <button key={p.id} onClick={() => setViewer(i)} aria-label={`Open ${p.pose} photo`} className="aspect-[3/4] overflow-hidden rounded-xl bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
            <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>

      {item.notes ? <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line">{item.notes}</p> : null}

      <div className="mt-3 flex gap-2">
        {reactions.map((r) => (
          <button
            key={r.emoji}
            aria-pressed={r.mine}
            aria-label={`React ${r.emoji}${r.count ? `, ${r.count} so far` : ""}`}
            onClick={() =>
              start(async () => {
                flip(r.emoji);
                await toggleReaction(item.id, r.emoji);
              })
            }
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm tabular-nums",
              r.mine ? "border-ink bg-surface-2 font-semibold" : "border-line",
            )}
          >
            <span aria-hidden>{r.emoji}</span>
            {r.count > 0 ? <span>{r.count}</span> : null}
          </button>
        ))}
      </div>

      {viewer != null ? <PhotoViewer photos={item.photos} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} title={you ? "You" : item.name} /> : null}
    </article>
  );
}

function PhotoViewer({
  photos,
  index,
  onIndex,
  onClose,
  title,
}: {
  photos: FeedItem["photos"];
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
