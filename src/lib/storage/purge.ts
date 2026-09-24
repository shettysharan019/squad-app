import { after } from "next/server";
import { deleteKeys, deletePrefix } from "./r2";

const ATTEMPTS = 3;

/**
 * Delete R2 objects after the response has gone, so a delete feels instant. Call it only once
 * the rows pointing at these objects are gone: from then on nothing can reach them, because
 * photos leave only through `/api/photos/<id>`, which needs a row. Keys carry a random suffix
 * and prefixes belong to a membership that no longer exists, so nothing uploaded afterwards
 * lands under them.
 *
 * Each step is retried; one that still fails is logged and leaves unreachable objects behind.
 */
export function purgeLater({ keys = [], prefixes = [] }: { keys?: string[]; prefixes?: string[] }): void {
  if (keys.length === 0 && prefixes.length === 0) return;
  after(async () => {
    await Promise.all([
      ...(keys.length ? [retry(() => deleteKeys(keys), keys.join(", "))] : []),
      ...prefixes.map((p) => retry(() => deletePrefix(p), p)),
    ]);
  });
}

async function retry(step: () => Promise<void>, what: string): Promise<void> {
  for (let i = 1; i <= ATTEMPTS; i++) {
    try {
      return await step();
    } catch (err) {
      if (i === ATTEMPTS) console.error(`R2 purge failed for ${what}`, err);
    }
  }
}
