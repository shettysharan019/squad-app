"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, House, Plus, User, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/progress", label: "Progress", icon: ChartColumn },
  { href: "/squad", label: "Squad", icon: Users },
  { href: "/profile", label: "Profile", icon: User },
];

export function BottomNav() {
  const pathname = usePathname();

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
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-md items-center justify-between px-4 pt-2.5">
        {TABS.slice(0, 2).map(tab)}
        <Link
          href="/checkin"
          aria-label="Weekly check-in"
          className="-mt-1 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-[0_6px_16px_-6px] shadow-brand/60 active:scale-95"
        >
          <Plus className="size-7" strokeWidth={2} aria-hidden />
        </Link>
        {TABS.slice(2).map(tab)}
      </div>
    </nav>
  );
}
