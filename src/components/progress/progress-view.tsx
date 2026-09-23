import Link from "next/link";
import { Camera, ChevronRight } from "lucide-react";
import type { CheckInView } from "@/lib/checkins/queries";
import { formatDayMonthYear } from "@/lib/dates";
import { EmptyState, ButtonLink } from "@/components/ui/primitives";
import { Compare } from "./compare";
import { WeightChart } from "./weight-chart";

/** Shared by your own Progress tab and a squad-mate's page. `checkIns` is oldest first. */
export function ProgressView({ checkIns, own }: { checkIns: CheckInView[]; own: boolean }) {
  const submitted = checkIns.filter((c) => c.submitted);
  if (checkIns.length === 0) {
    return (
      <EmptyState icon={<Camera className="size-5" />} title={own ? "Your first check-in starts the story." : "No check-ins yet."}>
        {own ? (
          <ButtonLink href="/checkin" className="mt-2 h-12 w-auto px-6">
            Check in now
          </ButtonLink>
        ) : null}
      </EmptyState>
    );
  }
  const weights = submitted.flatMap((c) => (c.weightKg != null ? [{ weekOf: c.weekOf, kg: c.weightKg }] : []));

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-[17px] font-semibold">Compare</h2>
        <Compare checkIns={submitted} />
      </section>
      <section>
        <h2 className="mb-3 text-[17px] font-semibold">Weight</h2>
        <WeightChart points={weights} />
      </section>
      <section>
        <h2 className="mb-3 text-[17px] font-semibold">Check-ins</h2>
        <ul className="flex flex-col gap-2.5">
          {checkIns.map((c) => {
            const row = (
              <>
                <div className="flex -space-x-3">
                  {c.photos.slice(0, 3).map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL
                    <img key={p.id} src={p.url} alt="" className="size-11 rounded-xl border-2 border-surface object-cover" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{formatDayMonthYear(c.weekOf)}</p>
                  <p className="text-sm text-ink-soft tabular-nums">
                    {c.weightKg != null ? `${c.weightKg} kg` : "No weight"} · {c.photos.length} photo{c.photos.length === 1 ? "" : "s"}
                    {c.submitted ? "" : " · Draft"}
                  </p>
                </div>
              </>
            );
            return (
              <li key={c.id}>
                {own ? (
                  <Link href={`/checkin?week=${c.weekOf}`} className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">
                    {row}
                    <ChevronRight className="size-4 text-ink-soft" aria-hidden />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
