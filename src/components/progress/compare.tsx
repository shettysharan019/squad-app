"use client";

import { useState } from "react";
import type { Pose } from "@/lib/db/schema";
import type { CheckInView } from "@/lib/checkins/queries";
import { formatDayMonth } from "@/lib/dates";
import { SegmentedTabs } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

/**
 * Before / after for any two check-ins. Slider mode stacks the two photos and reveals the
 * "after" from the left; the handle is a real range input, so it works with a keyboard and
 * a screen reader as well as a thumb.
 */
export function Compare({ checkIns }: { checkIns: CheckInView[] }) {
  // Oldest first: "before" defaults to the first check-in, "after" to the latest.
  const withPhotos = checkIns.filter((c) => c.photos.length > 0);
  const [beforeId, setBeforeId] = useState(withPhotos[0]?.id);
  const [afterId, setAfterId] = useState(withPhotos[withPhotos.length - 1]?.id);
  const [pose, setPose] = useState<Pose>("front");
  const [mode, setMode] = useState<"slider" | "side">("slider");
  const [split, setSplit] = useState(50);

  if (withPhotos.length < 2) {
    return (
      <p className="rounded-[var(--radius-card)] bg-surface px-5 py-6 text-center text-sm text-ink-soft">
        After two check-ins with photos, you can compare them here.
      </p>
    );
  }

  const before = withPhotos.find((c) => c.id === beforeId) ?? withPhotos[0];
  const after = withPhotos.find((c) => c.id === afterId) ?? withPhotos[withPhotos.length - 1];
  const bPhoto = before.photos.find((p) => p.pose === pose);
  const aPhoto = after.photos.find((p) => p.pose === pose);

  const weekSelect = (value: string, onChange: (id: string) => void, label: string) => (
    <label className="flex flex-1 flex-col gap-1 text-xs text-ink-soft">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-[15px] text-ink"
      >
        {withPhotos.map((c) => (
          <option key={c.id} value={c.id}>
            {formatDayMonth(c.weekOf)}
            {c.weightKg != null ? ` · ${c.weightKg} kg` : ""}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3">
        {weekSelect(before.id, setBeforeId, "Before")}
        {weekSelect(after.id, setAfterId, "After")}
      </div>
      <SegmentedTabs
        label="Pose"
        value={pose}
        onChange={setPose}
        options={[
          { value: "front", label: "Front" },
          { value: "side", label: "Side" },
          { value: "back", label: "Back" },
        ]}
      />

      {!bPhoto || !aPhoto ? (
        <p className="rounded-[var(--radius-card)] bg-surface px-5 py-6 text-center text-sm text-ink-soft">
          One of these weeks has no {pose} photo. Try another pose or week.
        </p>
      ) : mode === "slider" ? (
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[var(--radius-card)] bg-surface-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
          <img src={bPhoto.url} alt={`Before, ${formatDayMonth(before.weekOf)}`} className="absolute inset-0 size-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
          <img
            src={aPhoto.url}
            alt={`After, ${formatDayMonth(after.weekOf)}`}
            className="absolute inset-0 size-full object-cover"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          />
          <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} aria-hidden>
            <span className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs font-bold text-ink shadow">
              ⇆
            </span>
          </div>
          <Tag className="left-3">{formatDayMonth(after.weekOf)}</Tag>
          <Tag className="right-3">{formatDayMonth(before.weekOf)}</Tag>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Reveal after photo"
            className="absolute inset-0 size-full cursor-ew-resize opacity-0"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {[
            { c: before, p: bPhoto, label: "Before" },
            { c: after, p: aPhoto, label: "After" },
          ].map(({ c, p, label }) => (
            <figure key={label} className="relative aspect-[3/4] overflow-hidden rounded-[var(--radius-card)] bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
              <img src={p.url} alt={`${label}, ${formatDayMonth(c.weekOf)}`} className="size-full object-cover" />
              <Tag className="left-2">{formatDayMonth(c.weekOf)}</Tag>
            </figure>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <button onClick={() => setMode(mode === "slider" ? "side" : "slider")} aria-pressed={mode === "side"} className="text-sm font-medium">
          {mode === "slider" ? "Show side by side" : "Show slider"}
        </button>
        {before.weightKg != null && after.weightKg != null ? (
          <span className="text-sm text-ink-soft tabular-nums">
            {after.weightKg - before.weightKg > 0 ? "+" : ""}
            {(after.weightKg - before.weightKg).toFixed(1)} kg
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Tag({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn("absolute top-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-medium text-white", className)}>{children}</span>
  );
}
