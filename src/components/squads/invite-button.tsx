"use client";

import { useState } from "react";
import { Check, Plus, Share2 } from "lucide-react";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";

async function shareInvite(squadName: string, code: string): Promise<"shared" | "copied" | "cancelled"> {
  const url = `${window.location.origin}/join/${code}`;
  const text = copy.invite(squadName, code, url);
  if (navigator.share) {
    try {
      await navigator.share({ title: `Join ${squadName}`, text });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}

/** The "Add" avatar on Home: opens the share sheet (WhatsApp etc.) with the invite link. */
export function InviteAvatar({ squadName, code }: { squadName: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        if ((await shareInvite(squadName, code)) === "copied") {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      }}
      className="flex w-[60px] shrink-0 flex-col items-center gap-1.5"
    >
      <span className="flex size-[52px] items-center justify-center rounded-full bg-surface-2">
        {copied ? <Check className="size-6 text-brand-deep" aria-hidden /> : <Plus className="size-6" strokeWidth={1.75} aria-hidden />}
      </span>
      <span className="text-[13px] text-ink-soft">{copied ? "Copied" : "Add"}</span>
    </button>
  );
}

export function InviteButton({ squadName, code, className }: { squadName: string; code: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        if ((await shareInvite(squadName, code)) === "copied") {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      }}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-ink px-5 text-[15px] font-medium text-white",
        className,
      )}
    >
      {copied ? <Check className="size-5" aria-hidden /> : <Share2 className="size-5" aria-hidden />}
      {copied ? "Invite copied" : "Invite friends"}
    </button>
  );
}
