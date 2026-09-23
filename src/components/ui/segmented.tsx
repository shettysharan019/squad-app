"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/** The pill track from the workout screen: active option is an ink pill with white text. */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-full bg-surface-2 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-10 flex-1 rounded-full text-[15px] transition-colors",
              active ? "bg-ink font-medium text-white" : "text-ink-soft",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Week chips from the check-in screen: "Sun / 21 Sep" cards, active one filled ink. */
export function WeekChips({
  weeks,
  value,
  onChange,
  marks,
}: {
  weeks: { key: string; top: string; bottom: string }[];
  value: string;
  onChange: (key: string) => void;
  /** Weeks that already have a submitted check-in get a dot and an sr-only word. */
  marks?: Set<string>;
}) {
  const track = useRef<HTMLDivElement>(null);
  // Keep the chosen week in view when it changes from outside the row, e.g. a swipe on the feed.
  useEffect(() => {
    const el = track.current;
    const chip = el?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el || !chip) return;
    const left = chip.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + chip.offsetWidth > el.scrollLeft + el.clientWidth) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ left: left - (el.clientWidth - chip.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
    }
  }, [value]);

  return (
    <div ref={track} role="radiogroup" aria-label="Check-in week" className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6">
      {weeks.map((w) => {
        const active = w.key === value;
        const done = marks?.has(w.key);
        return (
          <button
            key={w.key}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(w.key)}
            className={cn(
              "relative flex min-w-[76px] flex-1 flex-col items-center rounded-[var(--radius-control)] px-3 py-2.5 text-sm leading-tight transition-colors",
              active ? "bg-ink text-white" : "bg-surface-2 text-ink-soft",
            )}
          >
            <span>{w.top}</span>
            <span className={cn("text-[13px]", active ? "text-white/80" : "text-ink-soft")}>{w.bottom}</span>
            {done ? (
              <>
                <span className={cn("absolute top-1.5 right-1.5 size-1.5 rounded-full", active ? "bg-mint" : "bg-brand")} aria-hidden />
                <span className="sr-only">(checked in)</span>
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
