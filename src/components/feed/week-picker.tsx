"use client";

import { useRouter } from "next/navigation";
import { WeekChips } from "@/components/ui/segmented";

export function FeedWeekPicker({ weeks, value, squadId }: { weeks: { key: string; top: string; bottom: string }[]; value: string; squadId: string }) {
  const router = useRouter();
  return <WeekChips weeks={weeks} value={value} onChange={(k) => router.replace(`/squad?week=${k}&squad=${squadId}`, { scroll: false })} />;
}
