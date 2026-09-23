"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, CircleCheck, Clock, Dumbbell, EllipsisVertical, Hash, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useLocalDb } from "@/lib/local/provider";
import { newId, type Exercise, type Template } from "@/lib/local/db";
import { comingSunday, formatWeekday, todayIST, weekday, weekDates } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { SegmentedTabs } from "@/components/ui/segmented";
import { Button, EmptyState, Field, inputClass } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";

type Tab = "today" | "week" | "library";

// Read on the tap that finishes a workout, never during render.
const timestamp = () => Date.now();

export function WorkoutPlan() {
  const [tab, setTab] = useState<Tab>("today");
  return (
    <>
      <SegmentedTabs
        label="Workout plan"
        value={tab}
        onChange={setTab}
        options={[
          { value: "today", label: "Today" },
          { value: "week", label: "This Week" },
          { value: "library", label: "Library" },
        ]}
      />
      <div className="mt-5">
        {tab === "today" ? <Today /> : tab === "week" ? <ThisWeek /> : <Library />}
      </div>
    </>
  );
}

function useToday() {
  const [today] = useState(() => todayIST());
  return today;
}

function Today() {
  const db = useLocalDb();
  const today = useToday();
  const [override, setOverride] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const [day, templates, sessions] = await Promise.all([
      db.schedule.get(weekday(today)),
      db.templates.orderBy("order").toArray(),
      db.sessions.where("date").equals(today).toArray(),
    ]);
    return { day, templates, sessions };
  }, [db, today]);
  const [editing, setEditing] = useState<Exercise | null>(null);

  if (!data) return null;
  const templateId = override ?? data.sessions[0]?.templateId ?? data.day?.templateId ?? null;
  const template = data.templates.find((t) => t.id === templateId);
  const session = data.sessions.find((s) => s.templateId === templateId);

  if (!template) {
    return (
      <EmptyState icon={<Dumbbell className="size-5" />} title="Rest day. Recovery counts too.">
        {data.templates.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-2">
            {data.templates.map((t) => (
              <button key={t.id} onClick={() => setOverride(t.id)} className="rounded-full bg-surface-2 px-4 py-2 text-sm">
                Do {t.name} anyway
              </button>
            ))}
          </div>
        ) : null}
      </EmptyState>
    );
  }

  const done = new Set(session?.done ?? []);
  const finished = Boolean(session?.finishedAt);

  async function ensureSession() {
    if (session) return session.id;
    const id = newId();
    await db.sessions.add({ id, date: today, templateId: template!.id, done: [], finishedAt: null });
    return id;
  }

  async function toggle(exerciseId: string) {
    const id = await ensureSession();
    await db.sessions.where("id").equals(id).modify((s) => {
      s.done = s.done.includes(exerciseId) ? s.done.filter((x) => x !== exerciseId) : [...s.done, exerciseId];
    });
  }

  async function finish() {
    const id = await ensureSession();
    await db.sessions.update(id, { finishedAt: timestamp() });
  }

  async function reopen() {
    if (session) await db.sessions.update(session.id, { finishedAt: null });
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-night p-5 text-white">
        <div className="pointer-events-none absolute -top-10 -right-16 size-56 rounded-full bg-white/[0.04]" aria-hidden />
        <p className="text-xs font-medium tracking-wide text-white/70 uppercase">Today&apos;s workout</p>
        <h2 className="mt-1.5 text-[28px] leading-tight font-bold">{template.name}</h2>
        <p className="mt-1 text-[15px] text-white/80">{template.focus}</p>
        <div className="mt-4 flex items-center gap-5 text-sm text-white/80">
          <span className="flex items-center gap-1.5">
            <Hash className="size-4" aria-hidden /> {template.exercises.length} exercises
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden /> ~{template.minutes} min
          </span>
        </div>
        {finished ? (
          <button onClick={reopen} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-white/10 text-[15px] font-medium">
            <CircleCheck className="size-5 text-mint" aria-hidden /> Workout done — tap to reopen
          </button>
        ) : session ? (
          <button onClick={finish} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-white text-[15px] font-semibold text-ink">
            <Check className="size-5" aria-hidden /> Finish Workout ({done.size}/{template.exercises.length})
          </button>
        ) : (
          <button onClick={ensureSession} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-white text-[15px] font-semibold text-ink">
            <Play className="size-4 fill-current" aria-hidden /> Start Workout
          </button>
        )}
      </div>

      <h3 className="mt-7 text-[17px] font-semibold">Exercises</h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {template.exercises.map((e) => (
          <ExerciseRow
            key={e.id}
            exercise={e}
            done={done.has(e.id)}
            onToggle={() => toggle(e.id)}
            onEdit={() => setEditing(e)}
            onRemove={() => db.templates.update(template.id, { exercises: template.exercises.filter((x) => x.id !== e.id) })}
          />
        ))}
      </ul>
      <button onClick={() => setEditing({ id: newId(), name: "", sets: 3, reps: "10–12" })} className="mt-3 flex items-center gap-2 py-2 text-[15px] font-medium">
        <Plus className="size-5" aria-hidden /> Add exercise
      </button>
      <ExerciseSheet
        exercise={editing}
        onClose={() => setEditing(null)}
        onSave={async (ex) => {
          const exists = template.exercises.some((x) => x.id === ex.id);
          await db.templates.update(template.id, {
            exercises: exists ? template.exercises.map((x) => (x.id === ex.id ? ex : x)) : [...template.exercises, ex],
          });
          setEditing(null);
        }}
      />
    </>
  );
}

function ExerciseRow({
  exercise,
  done,
  onToggle,
  onEdit,
  onRemove,
}: {
  exercise: Exercise;
  done: boolean;
  onToggle?: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <li className="relative flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5">
      {onToggle ? (
        <button
          onClick={onToggle}
          aria-pressed={done}
          aria-label={`${exercise.name} ${done ? "done" : "not done"}`}
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px]",
            done ? "border-brand bg-brand text-white" : "border-ink-soft text-transparent",
          )}
        >
          <Check className="size-4" strokeWidth={3} aria-hidden />
        </button>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[15px] font-medium", done && "text-ink-soft line-through")}>{exercise.name}</p>
        <p className="text-sm text-ink-soft">
          {exercise.sets} sets • {exercise.reps} reps
        </p>
      </div>
      <button onClick={() => setMenu((m) => !m)} aria-label={`Options for ${exercise.name}`} aria-expanded={menu} className="-mr-2 flex size-9 items-center justify-center rounded-full text-ink-soft">
        <EllipsisVertical className="size-5" aria-hidden />
      </button>
      {menu ? (
        <div className="absolute top-12 right-3 z-10 w-40 overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface shadow-lg">
          <button onClick={() => { setMenu(false); onEdit(); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px]">
            <Pencil className="size-4" aria-hidden /> Edit
          </button>
          <button onClick={() => { setMenu(false); onRemove(); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px] text-danger">
            <Trash2 className="size-4" aria-hidden /> Remove
          </button>
        </div>
      ) : null}
    </li>
  );
}

function ExerciseSheet({ exercise, onClose, onSave }: { exercise: Exercise | null; onClose: () => void; onSave: (e: Exercise) => void }) {
  return (
    <Sheet open={Boolean(exercise)} onClose={onClose} title={exercise?.name ? "Edit exercise" : "Add exercise"}>
      {exercise ? <ExerciseForm key={exercise.id} exercise={exercise} onSave={onSave} /> : null}
    </Sheet>
  );
}

function ExerciseForm({ exercise, onSave }: { exercise: Exercise; onSave: (e: Exercise) => void }) {
  const [name, setName] = useState(exercise.name);
  const [sets, setSets] = useState(String(exercise.sets));
  const [reps, setReps] = useState(exercise.reps);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onSave({ id: exercise.id, name: name.trim(), sets: Math.max(1, Math.min(20, Number(sets) || 3)), reps: reps.trim() || "10" });
      }}
    >
      <Field label="Exercise" htmlFor="ex-name">
        <input id="ex-name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Cable Fly" className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sets" htmlFor="ex-sets">
          <input id="ex-sets" inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Reps" htmlFor="ex-reps">
          <input id="ex-reps" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="8–10" className={inputClass} />
        </Field>
      </div>
      <Button type="submit">Save</Button>
    </form>
  );
}

function ThisWeek() {
  const db = useLocalDb();
  const today = useToday();
  const dates = weekDates(comingSunday(today));
  const data = useLiveQuery(async () => {
    const [schedule, templates, sessions] = await Promise.all([
      db.schedule.toArray(),
      db.templates.orderBy("order").toArray(),
      db.sessions.where("date").anyOf(dates).toArray(),
    ]);
    return { schedule, templates, sessions };
  }, [db, dates.join()]);
  if (!data) return null;

  return (
    <ul className="flex flex-col gap-2.5">
      {dates.map((date) => {
        const wd = weekday(date);
        const templateId = data.schedule.find((d) => d.weekday === wd)?.templateId ?? "";
        const finished = data.sessions.some((s) => s.date === date && s.finishedAt);
        return (
          <li key={date} className={cn("flex items-center gap-3 rounded-[var(--radius-card)] border bg-surface px-4 py-3", date === today ? "border-ink" : "border-line")}>
            <span className="w-11 text-[15px] font-semibold">{formatWeekday(date)}</span>
            <select
              aria-label={`Workout for ${formatWeekday(date)}`}
              value={templateId}
              onChange={(e) => db.schedule.put({ weekday: wd, templateId: e.target.value || null })}
              className="min-w-0 flex-1 bg-transparent py-1 text-[15px] focus:outline-none"
            >
              <option value="">Rest</option>
              {data.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {finished ? (
              <span className="flex items-center gap-1 text-sm font-medium text-brand-deep">
                <CircleCheck className="size-4" aria-hidden /> Done
              </span>
            ) : date === today ? (
              <span className="text-sm text-ink-soft">Today</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Library() {
  const db = useLocalDb();
  const templates = useLiveQuery(() => db.templates.orderBy("order").toArray(), [db]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ templateId: string; exercise: Exercise } | null>(null);
  if (!templates) return null;

  async function addTemplate() {
    const id = newId();
    await db.templates.add({ id, name: "New Workout", focus: "Full body", minutes: 45, exercises: [], order: templates!.length });
    setOpenId(id);
  }

  async function removeTemplate(t: Template) {
    await db.transaction("rw", db.templates, db.schedule, async () => {
      await db.templates.delete(t.id);
      await db.schedule.where("weekday").between(0, 6, true, true).modify((d) => {
        if (d.templateId === t.id) d.templateId = null;
      });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-soft">Your plan lives on this phone. Start from the push / pull / legs split or build your own.</p>
      {templates.map((t) => {
        const open = openId === t.id;
        return (
          <div key={t.id} className="rounded-[var(--radius-card)] border border-line bg-surface">
            <button onClick={() => setOpenId(open ? null : t.id)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-4 text-left">
              <span>
                <span className="block text-[15px] font-semibold">{t.name}</span>
                <span className="block text-sm text-ink-soft">
                  {t.focus} · {t.exercises.length} exercises
                </span>
              </span>
              <Pencil className="size-4 text-ink-soft" aria-hidden />
            </button>
            {open ? (
              <div className="flex flex-col gap-3 border-t border-line px-4 pt-4 pb-4">
                <input aria-label="Workout name" value={t.name} onChange={(e) => db.templates.update(t.id, { name: e.target.value })} className={inputClass} />
                <input aria-label="Focus" value={t.focus} onChange={(e) => db.templates.update(t.id, { focus: e.target.value })} className={inputClass} />
                <ul className="flex flex-col gap-2">
                  {t.exercises.map((e) => (
                    <ExerciseRow
                      key={e.id}
                      exercise={e}
                      done={false}
                      onEdit={() => setEditing({ templateId: t.id, exercise: e })}
                      onRemove={() => db.templates.update(t.id, { exercises: t.exercises.filter((x) => x.id !== e.id) })}
                    />
                  ))}
                </ul>
                <div className="flex items-center justify-between">
                  <button onClick={() => setEditing({ templateId: t.id, exercise: { id: newId(), name: "", sets: 3, reps: "10–12" } })} className="flex items-center gap-2 py-2 text-[15px] font-medium">
                    <Plus className="size-5" aria-hidden /> Add exercise
                  </button>
                  <button onClick={() => removeTemplate(t)} className="flex items-center gap-1.5 py-2 text-sm text-danger">
                    <Trash2 className="size-4" aria-hidden /> Delete
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      <Button variant="secondary" onClick={addTemplate} className="w-full">
        <Plus className="size-5" aria-hidden /> New workout
      </Button>
      <ExerciseSheet
        exercise={editing?.exercise ?? null}
        onClose={() => setEditing(null)}
        onSave={async (ex) => {
          const t = templates.find((x) => x.id === editing?.templateId);
          if (!t) return;
          const exists = t.exercises.some((x) => x.id === ex.id);
          await db.templates.update(t.id, { exercises: exists ? t.exercises.map((x) => (x.id === ex.id ? ex : x)) : [...t.exercises, ex] });
          setEditing(null);
        }}
      />
    </div>
  );
}
