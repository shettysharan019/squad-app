/**
 * Proves the schema itself refuses cross-squad rows, against the real database.
 * Everything runs inside one transaction that is always rolled back — it leaves nothing behind.
 *
 *   npm run verify:isolation
 */
import { config } from "dotenv";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

config({ path: ".env.local" });
neonConfig.webSocketConstructor = ws;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
let failures = 0;

async function main() {
  const c = await pool.connect();
  const q = async (sql: string, params: unknown[] = []) => (await c.query(sql, params)).rows;
  const one = async (sql: string, params: unknown[] = []) => (await q(sql, params))[0];

  async function mustFail(label: string, sql: string, params: unknown[]) {
    await q("savepoint s");
    try {
      await q(sql, params);
      console.error(`✗ ${label}: was allowed`);
      failures++;
    } catch {
      console.log(`✓ ${label}: refused`);
    }
    await q("rollback to savepoint s");
  }

  await q("begin");
  try {
    const u1 = (await one("insert into users (google_sub, email, name) values ('t1','a@x','A') returning id")).id;
    const u2 = (await one("insert into users (google_sub, email, name) values ('t2','b@x','B') returning id")).id;
    const sA = (await one("insert into squads (name, invite_code, owner_id) values ('A','TESTAAAA',$1) returning id", [u1])).id;
    const sB = (await one("insert into squads (name, invite_code, owner_id) values ('B','TESTBBBB',$1) returning id", [u2])).id;
    await q("insert into squad_members (squad_id, user_id, role) values ($1,$2,'owner'),($1,$3,'member'),($4,$3,'owner')", [sA, u1, u2, sB]);

    await mustFail("check-in in a squad you're not in", "insert into check_ins (squad_id, user_id, week_of) values ($1,$2,'2026-09-27')", [sB, u1]);

    // Asking to join grants nothing until the owner says yes.
    await q("insert into join_requests (squad_id, user_id) values ($1,$2)", [sB, u1]);
    await mustFail("check-in from someone who has only asked to join", "insert into check_ins (squad_id, user_id, week_of) values ($1,$2,'2026-09-27')", [sB, u1]);

    await mustFail("goal in a squad you're not in", "insert into goals (squad_id, user_id, r2_key, content_type, bytes) values ($1,$2,'g0','image/jpeg',1)", [sB, u1]);

    const cA = (await one("insert into check_ins (squad_id, user_id, week_of) values ($1,$2,'2026-09-27') returning id", [sA, u2])).id;
    const cB = (await one("insert into check_ins (squad_id, user_id, week_of) values ($1,$2,'2026-09-27') returning id", [sB, u2])).id;

    await mustFail(
      "photo filed under another squad than its check-in",
      "insert into check_in_photos (check_in_id, squad_id, user_id, pose, r2_key, content_type, bytes) values ($1,$2,$3,'front','k1','image/jpeg',1)",
      [cA, sB, u2],
    );
    await mustFail("reaction filed under another squad", "insert into reactions (check_in_id, squad_id, user_id, emoji) values ($1,$2,$3,'🔥')", [cA, sB, u2]);
    await mustFail("reaction from a non-member", "insert into reactions (check_in_id, squad_id, user_id, emoji) values ($1,$2,$3,'🔥')", [cB, sB, u1]);

    await q("insert into check_in_photos (check_in_id, squad_id, user_id, pose, r2_key, content_type, bytes) values ($1,$2,$3,'front','kA','image/jpeg',1)", [cA, sA, u2]);
    await q("insert into check_in_photos (check_in_id, squad_id, user_id, pose, r2_key, content_type, bytes) values ($1,$2,$3,'front','kB','image/jpeg',1)", [cB, sB, u2]);
    await q("insert into reactions (check_in_id, squad_id, user_id, emoji) values ($1,$2,$3,'💪')", [cA, sA, u1]);
    await q("insert into goals (squad_id, user_id, r2_key, content_type, bytes) values ($1,$2,'gA','image/jpeg',1),($3,$2,'gB','image/jpeg',1)", [sA, u2, sB]);

    // Leaving squad A removes B's check-in, photo, reactions and goal there — and only there.
    await q("delete from squad_members where squad_id = $1 and user_id = $2", [sA, u2]);
    const leftA = (await one("select count(*)::int n from check_ins where squad_id = $1 and user_id = $2", [sA, u2])).n;
    const keptB = (await one("select count(*)::int n from check_in_photos where squad_id = $1", [sB])).n;
    const reactionsA = (await one("select count(*)::int n from reactions where check_in_id = $1", [cA])).n;
    const goalA = (await one("select count(*)::int n from goals where squad_id = $1 and user_id = $2", [sA, u2])).n;
    const goalB = (await one("select count(*)::int n from goals where squad_id = $1 and user_id = $2", [sB, u2])).n;
    if (leftA === 0 && reactionsA === 0 && keptB === 1 && goalA === 0 && goalB === 1) console.log("✓ leaving a squad cascades there and nowhere else");
    else {
      console.error(`✗ cascade: leftA=${leftA} reactionsA=${reactionsA} keptB=${keptB} goalA=${goalA} goalB=${goalB}`);
      failures++;
    }
  } finally {
    await q("rollback");
    c.release();
    await pool.end();
  }
  if (failures) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
