"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { compressAvatar } from "@/lib/client/compress";
import { Avatar } from "@/components/ui/avatar";
import { ErrorText } from "@/components/ui/primitives";
import { ImageEditor } from "@/components/ui/image-editor";

/** Your picture on the Profile screen: tap it to choose a new one. The squad sees it next to your name. */
export function AvatarEditor({ name, src, children }: { name: string; src: string | null; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<File | null>(null);

  const send = (init: RequestInit) =>
    start(async () => {
      setError(null);
      const res = await fetch("/api/avatars/me", init).catch(() => null);
      if (!res?.ok) {
        const body = (await res?.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Couldn't update your picture. Check your connection and try again.");
        return;
      }
      router.refresh();
    });

  async function pick(file: File | undefined) {
    if (!file) return;
    let small: File;
    try {
      small = await compressAvatar(file);
    } catch {
      setError("That file isn't a photo we can read.");
      return;
    }
    const body = new FormData();
    body.set("file", small);
    send({ method: "POST", body });
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          aria-label={src ? "Change profile picture" : "Add profile picture"}
          className="relative shrink-0 rounded-full disabled:opacity-60"
        >
          <Avatar name={name} src={src} you size={60} />
          <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-canvas bg-ink text-white">
            {/* Sized by attribute, not class: Safari sizes an svg flex item from its 24px attributes. */}
            <Camera size={12} className="block shrink-0" strokeWidth={2} aria-hidden />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          {children}
          {src ? (
            <button type="button" onClick={() => send({ method: "DELETE" })} disabled={pending} className="mt-1 text-sm font-medium text-ink-soft">
              Remove picture
            </button>
          ) : null}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) setEditing(file);
        }}
      />
      {editing ? (
        <ImageEditor
          file={editing}
          aspect={1}
          round
          maxSide={1024}
          onCancel={() => setEditing(null)}
          onDone={(edited) => {
            setEditing(null);
            void pick(edited);
          }}
        />
      ) : null}
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>
    </div>
  );
}
