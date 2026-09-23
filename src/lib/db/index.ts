import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";
import { requireEnv } from "@/lib/env";

// The WebSocket driver (not neon-http) because squad creation, leaving and sharing a
// check-in to several squads each need a real transaction.
neonConfig.webSocketConstructor = ws;

type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { squadDb?: DB };

function create(): DB {
  const pool = new Pool({ connectionString: requireEnv("DATABASE_URL") });
  return drizzle({ client: pool, schema });
}

/** Lazily built so a missing DATABASE_URL fails the request that needs it, not the build. */
export function db(): DB {
  globalForDb.squadDb ??= create();
  return globalForDb.squadDb;
}

export { schema };
