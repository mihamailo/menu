import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("two members share a revision and a third user cannot read or edit", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select current_setting('app.user_id')::uuid$$;
 grant usage on schema auth to authenticated;
 create publication supabase_realtime;`);
    await pg.exec(
      readFileSync("../supabase/migrations/202612220001_menu.sql", "utf8"),
    );
    const users = Array.from({ length: 3 }, () => crypto.randomUUID());
    for (const id of users)
      await pg.query("insert into auth.users values ($1)", [id]);
    await pg.query(
      "insert into menu_members values (1,$1),(2,$2)",
      users.slice(0, 2),
    );
    await pg.exec("set role authenticated");
    const login = (n: number) => pg.exec("set app.user_id='" + users[n] + "'");
    await login(0);
    const update = `update household_menu set body='{"products":[],"dishes":[],"batches":[],"extras":[],"checked":[]}',revision=1`;
    await pg.exec(update);
    await login(1);
    assert.equal(
      (await pg.query("select revision from household_menu")).rows[0].revision,
      1,
    );
    await assert.rejects(pg.exec(update), /Stale menu/);
    await login(2);
    assert.equal(
      (await pg.query("select * from household_menu")).rows.length,
      0,
    );
    assert.equal((await pg.query(update)).affectedRows, 0);
    await assert.rejects(
      pg.exec("delete from menu_members"),
      /permission denied/,
    );
  } finally {
    await pg.close();
  }
});
