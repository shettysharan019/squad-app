"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { Pose } from "@/lib/db/schema";
import type { CheckInView } from "@/lib/checkins/queries";
import { deleteCheckIn, removePhoto, saveCheckIn } from "@/lib/checkins/actions";
import { compressPhoto } from "@/lib/client/compress";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";
import { TopBar } from "@/components/ui/layout";
import { WeekChips } from "@/components/ui/segmented";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/primitives";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { ImageEditor } from "@/components/ui/image-editor";
import { Camera } from "@/components/ui/camera";
import { PoseGuide } from "./pose-guide";

const POSES: { pose: Pose; label: string }[] = [
  { pose: "front", label: "Front" },
  { pose: "side", label: "Side" },
  { pose: "back", label: "Back" },
];

type Slot =
  | { state: "empty" }
  | { state: "uploading"; preview: string }
  | { state: "done"; url: string; photoId: string }
  | { state: "error"; preview: string; file: File; message: string };

export function CheckInForm({
  squadId,
  squadName,
  weekOf,
  weeks,
  submittedWeeks,
  existing,
  otherSquads,
  header,
}: {
  squadId: string;
  squadName: string | null;
  weekOf: string;
  weeks: { key: string; top: string; bottom: string }[];
  submittedWeeks: string[];
  existing: CheckInView | null;
  otherSquads: { id: string; name: string; alreadyShared: boolean }[];
  header: ReactNode;
}) {
  const router = useRouter();
  const [slots, setSlots] = useState<Record<Pose, Slot>>(() => {
    const init = { front: { state: "empty" }, side: { state: "empty" }, back: { state: "empty" } } as Record<Pose, Slot>;
    for (const p of existing?.photos ?? []) init[p.pose] = { state: "done", url: p.url, photoId: p.id };
    return init;
  });
  const [weight, setWeight] = useState(existing?.weightKg != null ? String(existing.weightKg) : "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [shareTo, setShareTo] = useState<string[]>(() => otherSquads.filter((s) => s.alreadyShared).map((s) => s.id));
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [hasRow, setHasRow] = useState(existing != null);
  const sharedTo = otherSquads.filter((s) => s.alreadyShared);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteFrom, setDeleteFrom] = useState<string[]>([]);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  const uploading = Object.values(slots).some((s) => s.state === "uploading");
  const hasPhoto = Object.values(slots).some((s) => s.state === "done");

  async function upload(pose: Pose, file: File, preview: string) {
    setSlots((s) => ({ ...s, [pose]: { state: "uploading", preview } }));
    try {
      const small = await compressPhoto(file);
      const body = new FormData();
      body.set("squadId", squadId);
      body.set("weekOf", weekOf);
      body.set("pose", pose);
      body.set("file", small);
      const res = await fetch("/api/checkins/photos", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { photoId?: string; url?: string; error?: string };
      if (!res.ok || !json.photoId || !json.url) throw new Error(json.error ?? "That photo didn't upload.");
      setSlots((s) => ({ ...s, [pose]: { state: "done", url: json.url!, photoId: json.photoId! } }));
      setHasRow(true);
      URL.revokeObjectURL(preview);
    } catch (err) {
      const message = err instanceof Error && err.message !== "Failed to fetch" ? err.message : "That photo didn't upload. Check your connection and tap to retry.";
      setSlots((s) => ({ ...s, [pose]: { state: "error", preview, file, message } }));
    }
  }

  async function clear(pose: Pose) {
    const slot = slots[pose];
    setSlots((s) => ({ ...s, [pose]: { state: "empty" } }));
    if (slot.state === "done") {
      const res = await removePhoto(slot.photoId);
      if (!res.ok) setError(res.error);
    }
    if (slot.state === "error") URL.revokeObjectURL(slot.preview);
  }

  function save() {
    setError(null);
    const w = weight.trim() ? Number(weight.replace(",", ".")) : null;
    if (w != null && (!Number.isFinite(w) || w < 20 || w > 400)) {
      setError("Weight should be in kg, like 68.5.");
      return;
    }
    if (!hasPhoto) {
      setError(copy.checkin.needPhoto);
      return;
    }
    startSave(async () => {
      const res = await saveCheckIn({ squadId, weekOf, weightKg: w, notes: notes.trim() || null, shareTo });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/squad?week=${weekOf}`);
    });
  }

  function askDelete() {
    setDeleteError(null);
    setDeleteFrom(sharedTo.map((s) => s.id));
    setConfirmDelete(true);
  }

  /** Clears the form at once and deletes in the background; a refusal puts it all back. */
  function remove() {
    const before = { slots, weight, notes, shareTo };
    setDeleteError(null);
    setSlots({ front: { state: "empty" }, side: { state: "empty" }, back: { state: "empty" } });
    setWeight("");
    setNotes("");
    setShareTo((cur) => cur.filter((id) => !deleteFrom.includes(id)));
    setHasRow(false);
    setConfirmDelete(false);
    startDelete(async () => {
      const res = await deleteCheckIn(squadId, weekOf, deleteFrom);
      if (!res.ok) {
        setSlots(before.slots);
        setWeight(before.weight);
        setNotes(before.notes);
        setShareTo(before.shareTo);
        setHasRow(true);
        setDeleteError(res.error);
        setConfirmDelete(true);
        return;
      }
      router.refresh();
    });
  }

  const canSave = hasPhoto && !uploading && !saving && !deleting;
  const weekLabel = weeks.find((w) => w.key === weekOf)?.bottom ?? weekOf;

  return (
    <>
      <TopBar
        backHref="/home"
        action={
          <button onClick={save} disabled={!canSave} className="px-2 text-[15px] font-semibold disabled:text-muted">
            Save
          </button>
        }
      />
      {header}
      {squadName ? (
        <p className="-mt-3 mb-5 text-sm text-ink-soft">
          Posting to <span className="font-medium text-ink">{squadName}</span>
        </p>
      ) : null}

      <WeekChips
        weeks={weeks}
        value={weekOf}
        marks={new Set(submittedWeeks)}
        onChange={(k) => router.replace(`/checkin?week=${k}&squad=${squadId}`)}
      />

      <section className="mt-7">
        <h2 className="text-[15px] font-semibold">Upload Photos</h2>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {POSES.map(({ pose, label }) => (
            <PhotoSlot key={pose} pose={pose} label={label} slot={slots[pose]} onPick={(f, p) => upload(pose, f, p)} onClear={() => clear(pose)} />
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-soft">Everyone in this squad will see these once you save.</p>
      </section>

      <div className="mt-7 flex flex-col gap-6">
        <Field label="Weight" hint="(optional)" htmlFor="weight">
          <div className="relative">
            <input
              id="weight"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="68.5"
              className={cn(inputClass, "pr-12 tabular-nums")}
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[15px] text-ink-soft">kg</span>
          </div>
        </Field>
        <Field label="Notes" hint="(optional)" htmlFor="notes">
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder={copy.checkin.notesPlaceholder}
            className={cn(inputClass, "resize-none")}
          />
        </Field>

        {otherSquads.length > 0 ? (
          <fieldset>
            <legend className="text-[15px] font-semibold">Also share to</legend>
            <p className="mt-1 text-sm text-ink-soft">Each squad gets its own copy. Leaving one never touches the other.</p>
            <div className="mt-3 flex flex-col gap-2">
              {otherSquads.map((s) => (
                <label key={s.id} className="group flex items-center justify-between rounded-[var(--radius-control)] border border-line bg-surface px-4 py-3.5 has-checked:border-ink">
                  <span className="text-[15px]">{s.name}</span>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={shareTo.includes(s.id)}
                    onChange={(e) => setShareTo((cur) => (e.target.checked ? [...cur, s.id] : cur.filter((id) => id !== s.id)))}
                  />
                  <span className="flex size-6 items-center justify-center rounded-full border border-line text-transparent group-has-checked:border-ink group-has-checked:bg-ink group-has-checked:text-white">
                    <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
                      <path d="M2.5 6.5l2.2 2L9.5 3.5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                    </svg>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>

      <div className="sticky bottom-0 -mx-6 mt-8 bg-canvas px-6 pt-3 pb-3">
        <ErrorText>{error}</ErrorText>
        <Button onClick={save} disabled={!canSave} pending={saving} className="mt-2">
          {existing?.submitted && hasRow ? "Update Check-in" : "Save Check-in"}
        </Button>
      </div>

      {hasRow ? (
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            onClick={askDelete}
            disabled={uploading || saving}
            className="flex items-center gap-2 py-2 text-[15px] font-medium text-danger disabled:opacity-50"
          >
            <Trash2 className="size-[18px]" strokeWidth={1.75} aria-hidden />
            {copy.checkin.delete}
          </button>
        </div>
      ) : null}

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete week of ${weekLabel}?`}
        confirmLabel="Delete check-in"
        danger
        pending={deleting}
        error={deleteError}
        onConfirm={remove}
      >
        <p>{copy.checkin.deleteBody}</p>
        {sharedTo.length > 0 ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-ink">Also delete the copy in</legend>
            {sharedTo.map((s) => (
              <label
                key={s.id}
                className="group flex cursor-pointer items-center justify-between rounded-[var(--radius-control)] border border-line bg-surface px-4 py-3 has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-ink"
              >
                <span className="text-[15px] text-ink">{s.name}</span>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={deleteFrom.includes(s.id)}
                  onChange={(e) => setDeleteFrom((cur) => (e.target.checked ? [...cur, s.id] : cur.filter((id) => id !== s.id)))}
                />
                <span
                  aria-hidden
                  className="flex size-5 items-center justify-center rounded-full border border-line group-has-checked:border-ink group-has-checked:bg-ink"
                >
                  <Check className="size-3.5 text-white opacity-0 group-has-checked:opacity-100" strokeWidth={3} />
                </span>
              </label>
            ))}
          </fieldset>
        ) : null}
      </ConfirmSheet>
    </>
  );
}

function PhotoSlot({
  pose,
  label,
  slot,
  onPick,
  onClear,
}: {
  pose: Pose;
  label: string;
  slot: Slot;
  onPick: (file: File, preview: string) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);
  // Where the photo being edited came from: cancelling a camera shot goes back to retake it.
  const [editing, setEditing] = useState<{ file: File; fromCamera: boolean } | null>(null);
  const image = slot.state === "done" ? slot.url : slot.state === "empty" ? null : slot.preview;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[var(--radius-card)] bg-surface-2">
        <button
          type="button"
          onClick={() => (slot.state === "error" ? onPick(slot.file, slot.preview) : setCamera(true))}
          disabled={slot.state === "uploading"}
          aria-label={slot.state === "error" ? `Retry ${label} photo` : `${image ? "Replace" : "Add"} ${label} photo`}
          className="absolute inset-0 flex items-center justify-center"
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- auth-gated URL; next/image can't forward the session cookie
            <img src={image} alt="" className={cn("size-full object-cover", slot.state !== "done" && "opacity-60")} />
          ) : (
            <PoseGuide pose={pose} strokeWidth={1.25} className="absolute inset-0 size-full text-muted" />
          )}
          {slot.state === "empty" ? (
            <span className="absolute bottom-3 flex size-8 items-center justify-center rounded-full bg-surface shadow-sm">
              <Plus className="size-5" aria-hidden />
            </span>
          ) : null}
          {slot.state === "uploading" ? <Loader2 className="absolute size-7 animate-spin text-ink" aria-label="Uploading" /> : null}
          {slot.state === "error" ? (
            <span className="absolute flex size-9 items-center justify-center rounded-full bg-surface text-danger">
              <RotateCcw className="size-5" aria-hidden />
            </span>
          ) : null}
        </button>
        {slot.state === "done" || slot.state === "error" ? (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${label} photo`}
            className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-ink/70 text-white"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) setEditing({ file, fromCamera: false });
          }}
        />
      </div>
      {camera ? (
        <Camera
          title={`${label} photo`}
          aspect={3 / 4}
          maxSide={2000}
          guide={<PoseGuide pose={pose} className="size-full" />}
          onClose={() => setCamera(false)}
          onLibrary={() => {
            setCamera(false);
            input.current?.click();
          }}
          onCapture={(file) => {
            setCamera(false);
            setEditing({ file, fromCamera: true });
          }}
        />
      ) : null}
      {editing ? (
        <ImageEditor
          file={editing.file}
          aspect={3 / 4}
          maxSide={2000}
          onCancel={() => {
            setCamera(editing.fromCamera);
            setEditing(null);
          }}
          onDone={(edited) => {
            setEditing(null);
            onPick(edited, URL.createObjectURL(edited));
          }}
        />
      ) : null}
      <span className="text-[13px] text-ink-soft">{label}</span>
      {slot.state === "error" ? <span className="text-center text-xs text-danger">{slot.message}</span> : null}
    </div>
  );
}
