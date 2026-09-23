"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ChartColumn, Droplet, Dumbbell, Utensils, type LucideIcon } from "lucide-react";
import { useLocalDb } from "@/lib/local/provider";
import { weekStats } from "@/lib/local/stats";
import { weekDates } from "@/lib/dates";
import { cn } from "@/lib/cn";

/**
 * The four tiles on Home. Workouts, nutrition and sleep come from this phone; consistency
 * comes from the server. A tile with nothing logged shows "—", never a made-up number.
 */
export function WeeklyTiles({ weekKey, consistency }: { weekKey: string; consistency: { pct: number; streak: number } | null }) {
  const db = useLocalDb();
  const stats = useLiveQuery(async () => {
    const dates = weekDates(weekKey);
    const [sessions, schedule, logs] = await Promise.all([
      db.sessions.where("date").anyOf(dates).toArray(),
      db.schedule.toArray(),
      db.dailyLogs.where("date").anyOf(dates).toArray(),
    ]);
    return weekStats(dates, sessions, schedule, logs);
  }, [db, weekKey]);

  return (
    <div className="no-scrollbar -mx-6 flex gap-2.5 overflow-x-auto px-6 pb-1">
      <Tile
        href="/workout"
        icon={Dumbbell}
        tone="text-brand"
        value={stats ? `${stats.workoutsDone}/${stats.workoutsPlanned}` : "—"}
        label="Workouts"
      />
      <Tile href="/progress" icon={Utensils} tone="text-brand" value={stats?.nutritionAvg != null ? `${Math.round(stats.nutritionAvg)}%` : "—"} label="Nutrition" />
      <Tile href="/progress" icon={Droplet} tone="text-sky" value={stats?.sleepAvg != null ? `${stats.sleepAvg.toFixed(1)}h` : "—"} label="Sleep" />
      <Tile href="/progress" icon={ChartColumn} tone="text-sage" value={consistency ? `${consistency.pct}%` : "—"} label="Consistency" />
    </div>
  );
}

function Tile({ href, icon: Icon, tone, value, label }: { href: string; icon: LucideIcon; tone: string; value: string; label: string }) {
  return (
    <Link href={href} className="flex w-[78px] shrink-0 flex-col gap-2 rounded-[var(--radius-card)] bg-surface-2 p-3.5 sm:w-[84px]">
      <Icon className={cn("size-5", tone)} strokeWidth={2} aria-hidden />
      <span className="mt-1 text-lg leading-none font-bold tabular-nums">{value}</span>
      <span className="text-xs text-ink-soft">{label}</span>
    </Link>
  );
}
