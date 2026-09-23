"use client";

import { useActionState } from "react";
import { createSquad, joinSquad, type SquadActionResult } from "@/lib/squads/actions";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/primitives";

export function CreateSquadForm() {
  const [state, action, pending] = useActionState<SquadActionResult | null, FormData>(createSquad, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Start a squad" htmlFor="squad-name">
        <input id="squad-name" name="name" required maxLength={40} placeholder="e.g. Sunday Shredders" className={inputClass} />
      </Field>
      <ErrorText>{state && !state.ok ? state.error : null}</ErrorText>
      <Button type="submit" pending={pending}>
        Create squad
      </Button>
    </form>
  );
}

export function JoinSquadForm({ defaultCode }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState<SquadActionResult | null, FormData>(joinSquad, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Join with a code" htmlFor="invite-code">
        <input
          id="invite-code"
          name="code"
          required
          defaultValue={defaultCode}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="8-character code"
          className={`${inputClass} font-medium tracking-[0.2em] uppercase`}
        />
      </Field>
      <ErrorText>{state && !state.ok ? state.error : null}</ErrorText>
      <Button type="submit" variant="secondary" pending={pending} className="w-full">
        Ask to join
      </Button>
    </form>
  );
}
