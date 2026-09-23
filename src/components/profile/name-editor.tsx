"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { renameMe } from "@/lib/auth/profile";
import { ErrorText, IconButton } from "@/components/ui/primitives";

/** Your name on the Profile screen, with a pencil to change what the squad calls you. */
export function NameEditor({ name }: { name: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <div className="flex items-center gap-1">
        <p className="min-w-0 truncate text-lg font-semibold">{name}</p>
        <IconButton
          label="Edit name"
          className="-my-2 size-9 shrink-0"
          onClick={() => {
            setValue(name);
            setError(null);
            setEditing(true);
          }}
        >
          <Pencil className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </IconButton>
      </div>
    );
  }

  const cancel = () => {
    setEditing(false);
    setError(null);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await renameMe(value);
          if (res.ok) setEditing(false);
          else setError(res.error);
        });
      }}
    >
      <div className="flex items-center gap-1">
        {/* Styled as the name itself, with an underline, so editing happens in place. */}
        <input
          aria-label="Your name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancel();
          }}
          maxLength={40}
          autoComplete="name"
          autoFocus
          disabled={pending}
          className="min-w-0 flex-1 border-b border-line bg-transparent text-lg leading-7 font-semibold text-ink focus:border-ink focus:outline-none disabled:opacity-60"
        />
        <IconButton
          type="submit"
          label="Save name"
          disabled={pending || !value.trim() || value.trim() === name}
          className="-my-2 size-9 shrink-0 text-brand-deep disabled:opacity-40"
        >
          {pending ? (
            <Loader2 className="size-[18px] animate-spin" aria-hidden />
          ) : (
            <Check className="size-[18px]" strokeWidth={1.75} aria-hidden />
          )}
        </IconButton>
        <IconButton type="button" label="Cancel" onClick={cancel} disabled={pending} className="-my-2 size-9 shrink-0 text-ink-soft">
          <X className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </IconButton>
      </div>
      <div className="mt-1">
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}
