import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/cn";

/** One phone column, centred on larger screens, clear of the notch. */
export function AppFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("pt-safe mx-auto flex min-h-dvh w-full max-w-md flex-col px-6", className)}>{children}</div>;
}

/** Back chevron left, an optional text action right — the check-in and workout screens. */
export function TopBar({ backHref, action }: { backHref: string; action?: ReactNode }) {
  return (
    <div className="-mx-2 flex h-12 items-center justify-between">
      <Link
        href={backHref}
        aria-label="Back"
        className="inline-flex size-10 items-center justify-center rounded-full active:bg-surface-2"
      >
        <ChevronLeft className="size-6" strokeWidth={1.75} />
      </Link>
      {action}
    </div>
  );
}

export function ScreenTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mt-3 mb-6 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-[15px] text-ink-soft">{subtitle}</p> : null}
      </div>
      {action ? <div className="-mr-2 shrink-0">{action}</div> : null}
    </header>
  );
}
