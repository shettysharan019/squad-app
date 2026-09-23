"use client";

import { useId, useState, type ReactNode } from "react";
import { Sheet } from "./sheet";
import { Button, ErrorText, inputClass } from "./primitives";
import { cn } from "@/lib/cn";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  danger?: boolean;
  pending?: boolean;
  error?: string | null;
  typeToConfirm?: string;
};

/**
 * Asks before an action that can't be undone. The body says exactly what goes and what stays;
 * `typeToConfirm` makes the person type a word (a squad's name) before the button unlocks,
 * for the few actions that delete things for other people too.
 */
export function ConfirmSheet({ open, onClose, title, pending = false, ...rest }: Props) {
  const close = () => {
    if (!pending) onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={title}>
      {/* Mounted only while open, so a half-typed confirmation never survives a close. */}
      <ConfirmBody {...rest} pending={pending} onCancel={close} />
    </Sheet>
  );
}

function ConfirmBody({
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  danger = false,
  pending,
  error,
  typeToConfirm,
}: Omit<Props, "open" | "onClose" | "title"> & { onCancel: () => void }) {
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const matches = !typeToConfirm || typed.trim().toLowerCase() === typeToConfirm.trim().toLowerCase();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (matches && !pending) onConfirm();
      }}
      aria-busy={pending}
    >
      <div className="flex flex-col gap-3 text-[15px] text-ink-soft">{children}</div>

      {typeToConfirm ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="text-sm text-ink-soft">
            Type <span className="font-semibold text-ink">{typeToConfirm}</span> to confirm
          </label>
          <input
            id={inputId}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className={inputClass}
          />
        </div>
      ) : null}

      <ErrorText>{error}</ErrorText>

      <div className="flex flex-col gap-2 pt-1">
        <Button type="submit" pending={pending} disabled={!matches} className={cn(danger && "bg-danger")}>
          {confirmLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending} className="w-full">
          Cancel
        </Button>
      </div>
    </form>
  );
}
