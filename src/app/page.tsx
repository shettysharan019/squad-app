import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signIn } from "@/auth";
import { currentUser } from "@/lib/squads/access";
import { AppFrame } from "@/components/ui/layout";
import { SquadArt, Wordmark } from "@/components/ui/brand";
import { Button } from "@/components/ui/primitives";
import { InstallHint } from "@/components/pwa/install-hint";
import { copy } from "@/lib/copy";

/** Only same-site paths survive, so a crafted link cannot bounce a sign-in elsewhere. */
function safeCallback(value: string | string[] | undefined): string {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/home";
}

export default async function Onboarding({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const callback = safeCallback(params.callbackUrl);
  // The same check every other page makes, not just "is there a cookie": a cookie for a
  // deleted account or a signed-out-everywhere session would otherwise bounce between here
  // and /home forever.
  if (await currentUser()) redirect(callback);

  async function start() {
    "use server";
    await signIn("google", { redirectTo: callback });
  }

  return (
    <AppFrame className="pb-safe">
      <form action={start} className="flex h-12 items-center justify-end">
        <button className="text-[15px] text-ink">Skip</button>
      </form>

      <div className="mt-[8vh] flex flex-col items-center text-center">
        <Wordmark className="text-[64px] sm:text-[72px]" />
        <p className="mt-3 text-2xl">{copy.onboarding.tagline}</p>
        <p className="mt-4 max-w-[19rem] text-base leading-relaxed text-ink-soft">{copy.onboarding.body}</p>
      </div>

      <SquadArt className="mx-auto mt-10 w-full max-w-[18rem]" />

      <div className="mt-auto flex flex-col gap-5 pt-10">
        {params.error ? (
          <p role="alert" className="text-center text-sm text-danger">
            Google sign-in didn&apos;t finish. Try again.
          </p>
        ) : null}
        <form action={start}>
          <Button type="submit">
            {copy.onboarding.cta}
            <ArrowRight className="size-5" aria-hidden />
          </Button>
        </form>
        <p className="text-center text-[15px] text-ink-soft">{copy.onboarding.footer}</p>
        <InstallHint />
      </div>
    </AppFrame>
  );
}
