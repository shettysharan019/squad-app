"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Minus, Plus } from "lucide-react";
import { useLocalDb } from "@/lib/local/provider";
import { todayIST } from "@/lib/dates";
import { Button, IconButton } from "@/components/ui/primitives";

/** Today's sleep and nutrition, saved to this phone only. */
export function DailyLogForm({ onDone }: { onDone: () => void }) {
  const db = useLocalDb();
  const [today] = useState(() => todayIST());
  const existing = useLiveQuery(() => db.dailyLogs.get(today), [db, today]);
  // Edits are kept separately so the saved values can load in without an effect.
  const [edit, setEdit] = useState<{ sleep?: number; nutrition?: number }>({});
  const sleep = edit.sleep ?? existing?.sleepHours ?? 7;
  const nutrition = edit.nutrition ?? existing?.nutritionPct ?? 80;

  async function save() {
    await db.dailyLogs.put({ date: today, sleepHours: sleep, nutritionPct: nutrition });
    onDone();
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-[15px] font-semibold">Sleep last night</p>
        <div className="mt-3 flex items-center justify-between rounded-[var(--radius-control)] bg-surface px-3 py-2">
          <IconButton label="Less sleep" onClick={() => setEdit((e) => ({ ...e, sleep: Math.max(0, sleep - 0.5) }))}>
            <Minus className="size-5" />
          </IconButton>
          <span className="text-2xl font-bold tabular-nums">{sleep.toFixed(1)}h</span>
          <IconButton label="More sleep" onClick={() => setEdit((e) => ({ ...e, sleep: Math.min(14, sleep + 0.5) }))}>
            <Plus className="size-5" />
          </IconButton>
        </div>
      </div>
      <div>
        <label htmlFor="nutrition" className="flex items-baseline justify-between text-[15px] font-semibold">
          Stuck to your nutrition plan
          <span className="text-2xl font-bold tabular-nums">{nutrition}%</span>
        </label>
        <input
          id="nutrition"
          type="range"
          min={0}
          max={100}
          step={10}
          value={nutrition}
          onChange={(e) => setEdit((s) => ({ ...s, nutrition: Number(e.target.value) }))}
          className="mt-3 w-full accent-brand"
        />
        <p className="mt-1 text-sm text-ink-soft">A rough guess is fine — it&apos;s the trend that counts.</p>
      </div>
      <Button onClick={save}>Save for today</Button>
    </div>
  );
}
