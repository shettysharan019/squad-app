"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Target } from "lucide-react";
import type { GoalView } from "@/lib/goals/queries";
import { MAX_CAPTION } from "@/lib/goals/queries";
import { compressPhoto } from "@/lib/client/compress";
import { copy } from "@/lib/copy";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { ImageEditor } from "@/components/ui/image-editor";
import { PhotoViewer } from "@/components/ui/photo-viewer";

/**
 * A member's goal photo at the top of their progress. Tapping the photo opens it full screen.
 * On your own, Edit opens a sheet to change the photo or caption, or remove it; with no goal
 * yet it invites you to add one. A squad-mate with no goal shows nothing.
 */
export function GoalCard({
  goal,
  own,
  squadId,
  squadName,
  name,
}: {
  goal: GoalView | null;
  own: boolean;
  squadId: string;
  /** Named in the editor when you are in more than one squad, since each has its own goal. */
  squadName?: string;
  name: string;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewer, setViewer] = useState(false);

  if (!goal && !own) return null;

  return (
    <section className="mb-8">
      {goal ? (
        <div className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-3">
          <button
            type="button"
            onClick={() => setViewer(true)}
            aria-label="Open goal photo"
            className="block aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl bg-surface-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL */}
            <img src={goal.url} alt="" className="size-full object-cover" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[13px] text-ink-soft">
              <Target size={14} strokeWidth={1.75} className="text-brand" aria-hidden />
              {own ? copy.goal.title : "Goal"}
            </p>
            <p className="mt-1 text-[17px] leading-snug font-semibold break-words">{goal.caption ?? copy.goal.homeFallback}</p>
            {own ? (
              <Button variant="secondary" onClick={() => setEditorOpen(true)} className="mt-3 h-10 px-4">
                Edit
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line bg-surface px-6 py-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-surface-2 text-brand">
            <Target className="size-5" strokeWidth={1.75} aria-hidden />
          </div>
          <p className="text-[15px] font-medium">{copy.goal.emptyTitle}</p>
          <p className="text-sm text-ink-soft">{copy.goal.emptyBody}</p>
          <Button variant="secondary" onClick={() => setEditorOpen(true)} className="mt-1">
            <ImagePlus size={18} strokeWidth={1.75} aria-hidden />
            {copy.goal.add}
          </Button>
        </div>
      )}

      {own && editorOpen ? (
        <GoalEditor goal={goal} squadId={squadId} squadName={squadName} onClose={() => setEditorOpen(false)} />
      ) : null}
      {viewer && goal ? (
        <PhotoViewer
          photos={[{ id: goal.id, url: goal.url, pose: "goal" }]}
          index={0}
          onIndex={() => {}}
          onClose={() => setViewer(false)}
          title={name}
        />
      ) : null}
    </section>
  );
}

/** Mounted only while open, so a half-made change never survives a close. */
function GoalEditor({
  goal,
  squadId,
  squadName,
  onClose,
}: {
  goal: GoalView | null;
  squadId: string;
  squadName?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const captionId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ file: File; preview: string } | null>(null);
  const [editing, setEditing] = useState<File | null>(null);
  const [caption, setCaption] = useState(goal?.caption ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [saving, startSave] = useTransition();
  const [removing, startRemove] = useTransition();

  const preview = picked?.preview ?? goal?.url ?? null;
  useEffect(() => {
    if (!picked) return;
    const url = picked.preview;
    return () => URL.revokeObjectURL(url);
  }, [picked]);

  async function request(url: string, init: RequestInit) {
    setError(null);
    const res = await fetch(url, init).catch(() => null);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? copy.goal.failed);
      return;
    }
    router.refresh();
    onClose();
  }

  function save() {
    if (!picked && !goal) {
      setError("Pick a photo for your goal first.");
      return;
    }
    startSave(async () => {
      const body = new FormData();
      body.set("squadId", squadId);
      body.set("caption", caption);
      if (picked) {
        try {
          body.set("file", await compressPhoto(picked.file));
        } catch {
          setError(copy.editor.unreadable);
          return;
        }
      }
      await request("/api/goals", { method: "POST", body });
    });
  }

  const busy = saving || removing;

  return (
    <>
      <Sheet open={!editing && !confirmRemove} onClose={() => !busy && onClose()} title={copy.goal.title}>
        <div className="flex flex-col gap-5">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            aria-label={preview ? "Change goal photo" : "Choose goal photo"}
            className="mx-auto flex aspect-[3/4] w-40 items-center justify-center overflow-hidden rounded-[var(--radius-card)] bg-surface-2 text-ink-soft disabled:opacity-60"
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL or a local preview
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm">
                <ImagePlus className="size-6" strokeWidth={1.75} aria-hidden />
                Choose a photo
              </span>
            )}
          </button>
          {preview ? (
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="-mt-2 text-sm font-medium">
              Change photo
            </button>
          ) : null}

          <Field label="Caption" hint="(optional)" htmlFor={captionId}>
            <input
              id={captionId}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={MAX_CAPTION}
              placeholder={copy.goal.captionPlaceholder}
              className={inputClass}
            />
          </Field>
          <p className="-mt-2 text-sm text-ink-soft">
            {squadName ? `Only ${squadName} sees it. Each squad has its own goal.` : "Only your squad sees it."}
          </p>

          <ErrorText>{error}</ErrorText>
          <Button onClick={save} pending={saving} disabled={busy}>
            Save goal
          </Button>
          {goal ? (
            <Button variant="ghost" onClick={() => setConfirmRemove(true)} disabled={busy} className="-mt-2 text-danger">
              {copy.goal.remove}
            </Button>
          ) : null}
        </div>
      </Sheet>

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
          aspect={3 / 4}
          maxSide={2000}
          onCancel={() => setEditing(null)}
          onDone={(edited) => {
            setEditing(null);
            setPicked({ file: edited, preview: URL.createObjectURL(edited) });
          }}
        />
      ) : null}
      <ConfirmSheet
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={copy.goal.removeTitle}
        confirmLabel={copy.goal.remove}
        danger
        pending={removing}
        error={error}
        onConfirm={() => startRemove(() => request(`/api/goals?squadId=${squadId}`, { method: "DELETE" }))}
      >
        <p className="text-[15px] text-ink-soft">{copy.goal.removeBody}</p>
      </ConfirmSheet>
    </>
  );
}
