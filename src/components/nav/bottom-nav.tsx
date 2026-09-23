"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Camera, ChartColumn, Dumbbell, House, Moon, Plus, User, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Sheet } from "@/components/ui/sheet";
import { DailyLogForm } from "@/components/progress/daily-log-form";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/progress", label: "Progress", icon: ChartColumn },
  { href: "/squad", label: "Squad", icon: Users },
  { href: "/profile", label: "Profile", icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  const [menu, setMenu] = useState<"closed" | "actions" | "log">("closed");

  const tab = (t: (typeof TABS)[number]) => {
    const active = pathname.startsWith(t.href);
    const Icon = t.icon;
    return (
      <Link
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        className={cn("flex w-16 flex-col items-center gap-1 text-xs", active ? "font-semibold text-ink" : "text-ink-soft")}
      >
        <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.12 : 0} aria-hidden />
        {t.label}
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-md items-center justify-between px-4 pt-2.5">
          {TABS.slice(0, 2).map(tab)}
          <button
            onClick={() => setMenu("actions")}
            aria-label="Quick add"
            aria-haspopup="dialog"
            className="-mt-1 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-[0_6px_16px_-6px] shadow-brand/60 active:scale-95"
          >
            <Plus className="size-7" strokeWidth={2} aria-hidden />
          </button>
          {TABS.slice(2).map(tab)}
        </div>
      </nav>

      <Sheet open={menu === "actions"} onClose={() => setMenu("closed")} title="Quick add">
        <ul className="flex flex-col gap-2">
          <QuickAction href="/checkin" icon={Camera} title="Weekly check-in" body="Photos, weight and a note" onPick={() => setMenu("closed")} />
          <QuickAction href="/workout" icon={Dumbbell} title="Today's workout" body="Tick off exercises as you go" onPick={() => setMenu("closed")} />
          <li>
            <button onClick={() => setMenu("log")} className="flex w-full items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4 text-left">
              <span className="flex size-11 items-center justify-center rounded-full bg-surface-2 text-sky">
                <Moon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-medium">Log today</span>
                <span className="block text-sm text-ink-soft">Sleep and nutrition — stays on this phone</span>
              </span>
            </button>
          </li>
        </ul>
      </Sheet>

      <Sheet open={menu === "log"} onClose={() => setMenu("closed")} title="Log today">
        <DailyLogForm onDone={() => setMenu("closed")} />
      </Sheet>
    </>
  );
}

function QuickAction({
  href,
  icon: Icon,
  title,
  body,
  onPick,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  body: string;
  onPick: () => void;
}) {
  return (
    <li>
      <Link href={href} onClick={onPick} className="flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4">
        <span className="flex size-11 items-center justify-center rounded-full bg-mint text-brand-deep">
          <Icon className="size-5" aria-hidden />
        </span>
        <span>
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-ink-soft">{body}</span>
        </span>
      </Link>
    </li>
  );
}
