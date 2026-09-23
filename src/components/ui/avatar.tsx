import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/**
 * Initials, not Google photos: the mockup's avatars are initials, and it keeps a friend's
 * profile picture out of screenshots of body photos. `you` fills with sage; a tick badge
 * marks "checked in this week" so the state never rests on colour alone.
 */
export function Avatar({
  name,
  you,
  checkedIn,
  size = 52,
  className,
}: {
  name: string;
  you?: boolean;
  checkedIn?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      <span
        className={cn(
          "flex size-full items-center justify-center rounded-full font-semibold",
          you ? "bg-sage text-white" : "bg-surface-2 text-ink",
        )}
        style={{ fontSize: Math.round(size * 0.36) }}
        aria-hidden
      >
        {initials(name)}
      </span>
      {checkedIn ? (
        <span className="absolute -right-0.5 -bottom-0.5 flex size-[18px] items-center justify-center rounded-full border-2 border-canvas bg-brand text-white">
          <Check className="size-2.5" strokeWidth={3.5} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}
