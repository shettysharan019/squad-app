"use client";

import { useRef, useTransition, type ReactNode, type TouchEvent } from "react";
import { useRouter } from "next/navigation";
import { WeekChips } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

const weekHref = (week: string, squadId: string) => `/squad?week=${week}&squad=${squadId}`;

export function FeedWeekPicker({ weeks, value, squadId }: { weeks: { key: string; top: string; bottom: string }[]; value: string; squadId: string }) {
  const router = useRouter();
  return <WeekChips weeks={weeks} value={value} onChange={(k) => router.replace(weekHref(k, squadId), { scroll: false })} />;
}

/**
 * Swipe left for the Sunday before, right to come back towards this one. `weeks` is newest
 * first. Touches that start on the week chips (they scroll sideways) or in an open photo viewer
 * (it swipes between poses) are left alone.
 */
export function WeekSwipe({ weeks, value, squadId, children }: { weeks: string[]; value: string; squadId: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const start = useRef<{ x: number; y: number } | null>(null);

  function onTouchStart(e: TouchEvent) {
    const target = e.target as Element;
    start.current =
      e.touches.length === 1 && !target.closest('[role="radiogroup"], [role="dialog"]')
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : null;
  }

  function onTouchEnd(e: TouchEvent) {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    // A deliberate sideways swipe, not a scroll that drifted.
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = weeks[weeks.indexOf(value) + (dx < 0 ? 1 : -1)];
    if (next) startTransition(() => router.replace(weekHref(next, squadId), { scroll: false }));
  }

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => (start.current = null)}
      aria-busy={pending}
      className={cn("transition-opacity motion-reduce:transition-none", pending && "opacity-60")}
    >
      {children}
    </div>
  );
}
