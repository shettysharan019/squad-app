"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { CheckInView } from "@/lib/checkins/queries";
import { Sheet } from "@/components/ui/sheet";
import { PhotoViewer } from "@/components/ui/photo-viewer";

/**
 * A squad-mate's check-in row on their page. Tapping it opens that week — photos, weight and
 * note — and a photo opens full screen. Only submitted check-ins reach here (`memberTimeline`).
 */
export function CheckInDetail({
  checkIn,
  name,
  title,
  children,
}: {
  checkIn: CheckInView;
  name: string;
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open ${title}`}
        className="flex w-full items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-left"
      >
        {children}
        <ChevronRight className="size-4 text-ink-soft" aria-hidden />
      </button>

      <Sheet open={open && viewer == null} onClose={() => setOpen(false)} title={title}>
        {checkIn.photos.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5">
            {checkIn.photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setViewer(i)}
                aria-label={`Open ${p.pose} photo`}
                className="flex flex-col gap-1.5"
              >
                <span className="block aspect-[3/4] w-full overflow-hidden rounded-xl bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
                  <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />
                </span>
                <span className="text-center text-[13px] text-ink-soft capitalize">{p.pose}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[15px] text-ink-soft">No photos this week.</p>
        )}
        <p className="mt-4 text-[15px] tabular-nums">
          {checkIn.weightKg != null ? <span className="font-semibold">{checkIn.weightKg} kg</span> : <span className="text-ink-soft">No weight</span>}
        </p>
        {checkIn.notes ? <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">{checkIn.notes}</p> : null}
      </Sheet>

      {viewer != null ? (
        <PhotoViewer photos={checkIn.photos} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} title={name} />
      ) : null}
    </>
  );
}
