"use client";

import { useState } from "react";
import type { Pose } from "@/lib/db/schema";
import type { CheckInView, PhotoView } from "@/lib/checkins/queries";
import type { GoalView } from "@/lib/goals/queries";
import { formatDayMonth } from "@/lib/dates";
import { SegmentedTabs } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

/** One side of the comparison: a check-in, or the goal photo (the same for every pose). */
type Frame = { id: string; label: string; option: string; weightKg: number | null; photo: (pose: Pose) => PhotoView | undefined };

const GOAL_ID = "goal";

/**
 * Before / after for any two check-ins, or a check-in against the goal photo. Slider mode
 * stacks the two photos and reveals the "after" from the left; the handle is a real range
 * input, so it works with a keyboard and a screen reader as well as a thumb.
 */
export function Compare({ checkIns, goal = null }: { checkIns: CheckInView[]; goal?: GoalView | null }) {
  // Oldest first: "before" defaults to the first check-in, "after" to the latest — or to the
  // goal while there is only one check-in to show.
  const weeks: Frame[] = checkIns
    .filter((c) => c.photos.length > 0)
    .map((c) => ({
      id: c.id,
      label: formatDayMonth(c.weekOf),
      option: `${formatDayMonth(c.weekOf)}${c.weightKg != null ? ` · ${c.weightKg} kg` : ""}`,
      weightKg: c.weightKg,
      photo: (pose) => c.photos.find((p) => p.pose === pose),
    }));
  const frames: Frame[] = goal
    ? [...weeks, { id: GOAL_ID, label: "Goal", option: "Goal", weightKg: null, photo: (pose) => ({ id: goal.id, pose, url: goal.url }) }]
    : weeks;
  const defaultAfter = weeks.length >= 2 ? weeks[weeks.length - 1] : frames[frames.length - 1];
  const [beforeId, setBeforeId] = useState(frames[0]?.id);
  const [afterId, setAfterId] = useState(defaultAfter?.id);
  const [pose, setPose] = useState<Pose>("front");
  const [mode, setMode] = useState<"slider" | "side">("slider");
  const [split, setSplit] = useState(50);

  if (frames.length < 2) {
    return (
      <p className="rounded-[var(--radius-card)] bg-surface px-5 py-6 text-center text-sm text-ink-soft">
        {goal ? "After your first check-in with photos, you can put it next to your goal here." : "After two check-ins with photos, you can compare them here."}
      </p>
    );
  }

  const before = frames.find((f) => f.id === beforeId) ?? frames[0];
  const after = frames.find((f) => f.id === afterId) ?? frames[frames.length - 1];
  const bPhoto = before.photo(pose);
  const aPhoto = after.photo(pose);

  const weekSelect = (value: string, onChange: (id: string) => void, label: string) => (
    <label className="flex flex-1 flex-col gap-1 text-xs text-ink-soft">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-[15px] text-ink"
      >
        {frames.map((f) => (
          <option key={f.id} value={f.id}>
            {f.option}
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
          <img src={bPhoto.url} alt={`Before, ${before.label}`} className="absolute inset-0 size-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
          <img
            src={aPhoto.url}
            alt={`After, ${after.label}`}
            className="absolute inset-0 size-full object-cover"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          />
          <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} aria-hidden>
            <span className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs font-bold text-ink shadow">
              ⇆
            </span>
          </div>
          <Tag className="left-3">{after.label}</Tag>
          <Tag className="right-3">{before.label}</Tag>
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
            { f: before, p: bPhoto, label: "Before" },
            { f: after, p: aPhoto, label: "After" },
          ].map(({ f, p, label }) => (
            <figure key={label} className="relative aspect-[3/4] overflow-hidden rounded-[var(--radius-card)] bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
              <img src={p.url} alt={`${label}, ${f.label}`} className="size-full object-cover" />
              <Tag className="left-2">{f.label}</Tag>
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
