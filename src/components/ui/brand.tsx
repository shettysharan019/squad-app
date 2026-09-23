import { cn } from "@/lib/cn";

/** "squad." — the green dot is the only green in the header. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("text-[34px] leading-none font-bold tracking-[-0.04em]", className)}>
      squad<span className="text-brand">.</span>
    </span>
  );
}

/** The three-figure mark from onboarding; the same art as the app icon (`scripts/generate-icons.ts`). */
export function SquadArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 86" className={className} aria-hidden>
      <path d="M10 84 Q8 56 32 52 Q46 50 52 62 L52 84 Z" className="fill-sage" />
      <path d="M90 84 Q92 56 68 52 Q54 50 48 62 L48 84 Z" className="fill-charcoal" />
      <path d="M32 84 Q32 60 50 58 Q68 60 68 84 Z" className="fill-surface-2" />
      <circle cx="30" cy="36" r="12" className="fill-sage" />
      <circle cx="50" cy="31" r="12" className="fill-sage-soft" />
      <circle cx="70" cy="36" r="12" className="fill-charcoal" />
    </svg>
  );
}
