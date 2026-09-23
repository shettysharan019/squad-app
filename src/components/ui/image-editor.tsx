"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { nanoid } from "nanoid";
import { Loader2, RotateCcw, RotateCw, Smile, Trash2, ZoomIn } from "lucide-react";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";
import {
  EMOJI_FONT,
  MAX_ZOOM,
  STICKER_MAX,
  STICKER_MIN,
  clamp,
  clampPan,
  coverScale,
  freshEdit,
  renderEdit,
  type Edit,
  type Turn,
} from "@/lib/client/edit-image";

/** Picked for covering a face first, then for fun. */
const EMOJI = ["😎", "🙈", "🫣", "🤫", "🥸", "😇", "🤖", "👽", "🐸", "🐵", "🐶", "🐱", "🔥", "💪", "⭐", "❤️"];

const GUTTER = 16;

/**
 * Full-screen editor shown after picking a photo: drag and pinch to crop and zoom, turn it a
 * quarter at a time, and drop emoji over anything you'd rather not show. "Done" hands back a
 * JPEG with the edit burned in — the unedited photo never leaves the phone.
 */
export function ImageEditor({
  file,
  aspect,
  round = false,
  maxSide,
  onCancel,
  onDone,
}: {
  file: File;
  /** Width over height of the crop. */
  aspect: number;
  /** Show a circular guide (profile pictures). The export is still the square around it. */
  round?: boolean;
  maxSide: number;
  onCancel: () => void;
  onDone: (edited: File) => void;
}) {
  const [img, setImg] = useState<{ el: HTMLImageElement; url: string } | null>(null);
  const [edit, setEdit] = useState<Edit>(freshEdit);
  const [selected, setSelected] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const target = useRef<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    let live = true;
    el.onload = () => live && setImg({ el, url });
    el.onerror = () => live && setError(copy.editor.unreadable);
    el.src = url;
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => setStage({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onCancel]);

  const fw = stage ? Math.max(0, Math.min(stage.w - GUTTER * 2, (stage.h - GUTTER * 2) * aspect)) : 0;
  const fh = fw / aspect;
  const natW = img?.el.naturalWidth ?? 1;
  const natH = img?.el.naturalHeight ?? 1;
  const sticker = edit.stickers.find((s) => s.id === selected) ?? null;

  function zoomTo(e: Edit, zoom: number): Edit {
    const z = clamp(zoom, 1, MAX_ZOOM);
    return { ...e, zoom: z, pan: clampPan(e.pan, natW, natH, e.turn, z, aspect) };
  }

  /** One finger drags; two fingers pinch. Applies to the touched emoji, or else the photo. */
  function move(dx: number, dy: number, scale: number) {
    if (!fw) return;
    const id = target.current;
    setEdit((e) => {
      if (id) {
        return {
          ...e,
          stickers: e.stickers.map((s) =>
            s.id === id
              ? { ...s, x: clamp(s.x + dx / fw, 0, 1), y: clamp(s.y + dy / fh, 0, 1), size: clamp(s.size * scale, STICKER_MIN, STICKER_MAX) }
              : s,
          ),
        };
      }
      const z = clamp(e.zoom * scale, 1, MAX_ZOOM);
      return { ...e, zoom: z, pan: clampPan({ x: e.pan.x + dx / fw, y: e.pan.y + dy / fh }, natW, natH, e.turn, z, aspect) };
    });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (pointers.current.size === 0) {
      const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-sticker]");
      target.current = hit?.dataset.sticker ?? null;
      setSelected(target.current);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    const before = [...pointers.current.values()].slice(0, 2);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = [...pointers.current.values()].slice(0, 2);
    if (after.length === 1) {
      move(after[0].x - before[0].x, after[0].y - before[0].y, 1);
      return;
    }
    const dist = (p: { x: number; y: number }[]) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
    move((after[0].x + after[1].x - before[0].x - before[1].x) / 2, (after[0].y + after[1].y - before[0].y - before[1].y) / 2, dist(after) / dist(before));
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
  }

  function addSticker(emoji: string) {
    const id = nanoid(8);
    setEdit((e) => ({ ...e, stickers: [...e.stickers, { id, emoji, x: 0.5, y: 0.35, size: 0.3 }] }));
    setSelected(id);
    setPicking(false);
  }

  function removeSticker(id: string) {
    setEdit((e) => ({ ...e, stickers: e.stickers.filter((s) => s.id !== id) }));
    setSelected(null);
  }

  function nudge(id: string, dx: number, dy: number) {
    setEdit((e) => ({
      ...e,
      stickers: e.stickers.map((s) => (s.id === id ? { ...s, x: clamp(s.x + dx, 0, 1), y: clamp(s.y + dy, 0, 1) } : s)),
    }));
  }

  async function done() {
    if (!img) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await renderEdit(img.el, edit, aspect, maxSide));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that edit. Try again.");
      setBusy(false);
    }
  }

  const s = fw ? coverScale(natW, natH, edit.turn, fw, fh) * edit.zoom : 0;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="image-editor-title" className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-ink text-white">
      <div className="pt-safe flex items-center justify-between px-3">
        <button type="button" onClick={onCancel} className="h-10 px-2 text-[15px]">
          Cancel
        </button>
        <h2 id="image-editor-title" className="text-[17px] font-semibold">
          {copy.editor.title}
        </h2>
        <button type="button" onClick={done} disabled={!img || busy} className="flex h-10 items-center gap-2 px-2 text-[15px] font-semibold disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Done
        </button>
      </div>

      <div
        ref={stageRef}
        className="relative flex-1 touch-none overflow-hidden select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => setEdit((cur) => zoomTo(cur, cur.zoom * Math.exp(-e.deltaY * 0.002)))}
      >
        {img && stage && fw > 0 ? (
          <>
            <div className="absolute" style={{ left: (stage.w - fw) / 2, top: (stage.h - fh) / 2, width: fw, height: fh }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL of the picked file */}
              <img
                src={img.url}
                alt=""
                draggable={false}
                className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
                style={{
                  width: natW * s,
                  height: natH * s,
                  transform: `translate(-50%, -50%) translate(${edit.pan.x * fw}px, ${edit.pan.y * fh}px) rotate(${edit.turn * 90}deg)`,
                }}
              />
              {edit.stickers.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-sticker={st.id}
                  aria-label={`Emoji ${st.emoji}. Arrow keys move it, Delete removes it.`}
                  aria-pressed={st.id === selected}
                  onFocus={() => setSelected(st.id)}
                  onKeyDown={(e) => {
                    const step = 0.02;
                    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
                    if (moves[e.key]) {
                      e.preventDefault();
                      nudge(st.id, ...moves[e.key]);
                    } else if (e.key === "Delete" || e.key === "Backspace") {
                      e.preventDefault();
                      removeSticker(st.id);
                    }
                  }}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 rounded-lg leading-none focus-visible:outline-none",
                    st.id === selected && "outline-2 outline-offset-4 outline-white outline-dashed",
                  )}
                  style={{ left: st.x * fw, top: st.y * fh, fontSize: st.size * fw, fontFamily: EMOJI_FONT }}
                >
                  {st.emoji}
                </button>
              ))}
            </div>
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute shadow-[0_0_0_100vmax_color-mix(in_oklab,var(--color-ink)_75%,transparent)] ring-1 ring-white/60",
                round && "rounded-full",
              )}
              style={{ left: (stage.w - fw) / 2, top: (stage.h - fh) / 2, width: fw, height: fh }}
            />
          </>
        ) : !error ? (
          <Loader2 className="absolute top-1/2 left-1/2 size-7 -translate-x-1/2 -translate-y-1/2 animate-spin" aria-label="Loading photo" />
        ) : null}
      </div>

      <div className="pb-safe flex flex-col gap-3 px-6 pt-3">
        {error ? (
          <p role="alert" className="text-center text-sm text-white">
            {error}
          </p>
        ) : (
          <p className="text-center text-[13px] text-white/70">{sticker ? copy.editor.stickerHint : copy.editor.hint}</p>
        )}

        <label className="flex items-center gap-3">
          {sticker ? <Smile className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden /> : <ZoomIn className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />}
          <span className="sr-only">{sticker ? "Emoji size" : "Zoom"}</span>
          {sticker ? (
            <input
              type="range"
              min={STICKER_MIN}
              max={STICKER_MAX}
              step={0.01}
              value={sticker.size}
              onChange={(e) => {
                const size = Number(e.target.value);
                setEdit((cur) => ({ ...cur, stickers: cur.stickers.map((x) => (x.id === sticker.id ? { ...x, size } : x)) }));
              }}
              className="w-full accent-white"
            />
          ) : (
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={edit.zoom}
              disabled={!img}
              onChange={(e) => setEdit((cur) => zoomTo(cur, Number(e.target.value)))}
              className="w-full accent-white"
            />
          )}
        </label>

        {picking ? (
          <div className="grid grid-cols-8 gap-1" role="group" aria-label="Pick an emoji">
            {EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => addSticker(emoji)}
                aria-label={`Add ${emoji}`}
                className="flex aspect-square items-center justify-center rounded-[var(--radius-control)] text-2xl active:bg-white/10"
                style={{ fontFamily: EMOJI_FONT }}
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex justify-around">
          <Tool
            label="Rotate"
            disabled={!img}
            onClick={() => setEdit((e) => ({ ...e, turn: ((e.turn + 1) % 4) as Turn, zoom: 1, pan: { x: 0, y: 0 } }))}
          >
            <RotateCw className="size-[22px]" strokeWidth={1.75} aria-hidden />
          </Tool>
          <Tool label="Emoji" pressed={picking} disabled={!img} onClick={() => setPicking((p) => !p)}>
            <Smile className="size-[22px]" strokeWidth={1.75} aria-hidden />
          </Tool>
          {sticker ? (
            <Tool label="Remove" onClick={() => removeSticker(sticker.id)}>
              <Trash2 className="size-[22px]" strokeWidth={1.75} aria-hidden />
            </Tool>
          ) : null}
          <Tool
            label="Reset"
            disabled={!img}
            onClick={() => {
              setEdit(freshEdit());
              setSelected(null);
            }}
          >
            <RotateCcw className="size-[22px]" strokeWidth={1.75} aria-hidden />
          </Tool>
        </div>
      </div>
    </div>
  );
}

function Tool({ label, pressed, disabled, onClick, children }: { label: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={cn(
        "flex min-w-16 flex-col items-center gap-1 rounded-[var(--radius-control)] px-2 py-1.5 text-xs disabled:opacity-50",
        pressed ? "bg-white font-semibold text-ink" : "active:bg-white/10",
      )}
    >
      {children}
      {label}
    </button>
  );
}
