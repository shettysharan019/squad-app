import { cn } from "@/lib/cn";

/** "squad." — the green dot is the only green in the header. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("text-[34px] leading-none font-bold tracking-[-0.04em]", className)}>
      squad<span className="text-brand">.</span>
    </span>
  );
}

/**
 * The three-figure logo. `public/logo.svg` is the single source: this, the browser-tab icon
 * and every app icon (`scripts/generate-icons.ts`) all come from it.
 */
export function SquadArt({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing
    <img src="/logo.svg" alt="" width={1390} height={850} className={cn("h-auto", className)} />
  );
}
