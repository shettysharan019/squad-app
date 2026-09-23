import type { Pose } from "@/lib/db/schema";

/** Thin outline figures for empty photo slots — front and back share one, side is a profile. */
export function Silhouette({ pose, className }: { pose: Pose; className?: string }) {
  return (
    <svg viewBox="0 0 60 140" className={className} fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      {pose === "side" ? (
        <path d="M30 6c5 0 8 4 8 9s-2 8-4 9l-1 5c6 2 9 6 9 12l-1 22c0 4-2 6-3 7l-1 22-1 30c0 3-2 5-4 5s-3-2-3-5l-1-28-1-26c-2-2-4-5-4-10l1-24c0-6 3-9 6-11l-1-4c-3-1-5-5-5-9 0-5 3-9 8-9z" />
      ) : (
        <path d="M30 6c5 0 8 4 8 9 0 4-2 8-4 9v4c8 1 14 4 15 11l3 26c0 3-1 4-3 4l-2-1-4-24-1 26 2 36c0 4-2 6-4 6s-4-2-4-5l-3-34h-2l-3 34c0 3-2 5-4 5s-4-2-4-6l2-36-1-26-4 24-2 1c-2 0-3-1-3-4l3-26c1-7 7-10 15-11v-4c-2-1-4-5-4-9 0-5 3-9 8-9z" />
      )}
    </svg>
  );
}
