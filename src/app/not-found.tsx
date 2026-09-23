import { AppFrame } from "@/components/ui/layout";
import { SquadArt } from "@/components/ui/brand";
import { ButtonLink } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <AppFrame className="pb-safe items-center justify-center text-center">
      <SquadArt className="w-32" />
      <h1 className="mt-6 text-[28px] font-bold">Nothing here</h1>
      <p className="mt-2 text-[15px] text-ink-soft">This page doesn&apos;t exist, or it belongs to a squad you&apos;re not in.</p>
      <ButtonLink href="/home" className="mt-8">
        Back to home
      </ButtonLink>
    </AppFrame>
  );
}
