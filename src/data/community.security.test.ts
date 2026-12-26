import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, it, expect } from "vitest";
import { IBGH_LEVELS } from "../domain/types";
const pg = new PGlite();
const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
const outsider = "33333333-3333-4333-8333-333333333333";
let club: string;
beforeAll(async () => {
  await pg.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values('${alice}'),('${bob}'),('${outsider}');`);
  await pg.exec(
    readFileSync(
      "supabase/migrations/20261109202434_community_clubs.sql",
      "utf8",
    ),
  );
  await pg.exec(
    `set role authenticated; set request.jwt.claim.sub='${alice}';`,
  );
  const result = await pg.query<{ id: string }>(
    "select public.dogsports_create_club('Testverein','Teststadt','Beschreibung') as id",
  );
  club = result.rows[0].id;
  await pg.exec(`reset role; insert into public.dogsports_club_members(club_id,user_id) values('${club}','${bob}');
    insert into public.dogsports_club_posts(club_id,user_id,result_id,author_name,dog_name,event_name,result_date,discipline,total,source_updated_at)
    values('${club}','${alice}','r','Alice','Dog','Prüfung','2026-11-09','FCI-VK3',278.52,now());`);
  await pg.exec(
    readFileSync(
      "supabase/migrations/20261109213230_community_notifications.sql",
      "utf8",
    ),
  );
  await pg.exec(readFileSync("supabase/migrations/20261226184306_allow_ibgh_club_posts.sql", "utf8"));
}, 30000);
afterAll(() => pg.close());
async function asUser<T>(id: string, fn: () => Promise<T>) {
  await pg.exec(
    `begin; set local role authenticated; set local request.jwt.claim.sub='${id}';`,
  );
  try {
    return await fn();
  } finally {
    await pg.exec("rollback");
  }
}
it("creates club and membership atomically, rejects duplicate club identity", async () => {
  await asUser(alice, async () => {
    expect(
      (await pg.query("select * from public.dogsports_club_members")).rows,
    ).toHaveLength(1);
    await expect(
      pg.query(
        "select public.dogsports_create_club(' testverein ','TESTSTADT','')",
      ),
    ).rejects.toThrow(/unique/);
  });
});
it("allows discovery but hides feed and membership identities from nonmembers", async () => {
  await asUser(outsider, async () => {
    expect(
      (await pg.query("select * from public.dogsports_clubs")).rows,
    ).toHaveLength(1);
    expect(
      (await pg.query("select * from public.dogsports_club_members")).rows,
    ).toHaveLength(0);
    expect(
      (await pg.query("select * from public.dogsports_club_posts")).rows,
    ).toHaveLength(0);
    await pg.exec(
      `insert into public.dogsports_club_members(club_id,user_id) values('${club}','${outsider}')`,
    );
    expect(
      (await pg.query("select * from public.dogsports_club_posts")).rows,
    ).toHaveLength(1);
  });
});
it("denies forged memberships and clubs created for another user", async () => {
  for (const sql of [
    `insert into public.dogsports_club_members(club_id,user_id) values('${club}','${outsider}')`,
    `insert into public.dogsports_clubs(name,created_by) values('Forged','${bob}')`,
  ])
    await asUser(alice, async () => {
      await expect(pg.exec(sql)).rejects.toThrow(/row-level security/);
    });
});
it("members see shared posts but cannot change or remove another member’s post", async () => {
  await asUser(bob, async () => {
    expect(
      (await pg.query("select * from public.dogsports_club_posts")).rows,
    ).toHaveLength(1);
    expect(
      (await pg.query("delete from public.dogsports_club_posts returning id"))
        .rows,
    ).toHaveLength(0);
    await expect(
      pg.exec("update public.dogsports_club_posts set total=100"),
    ).rejects.toThrow(/permission denied/);
  });
});
function insertPost(userId: string, level: string, total: number | null, resultId: string) {
  return pg.query(
    `insert into public.dogsports_club_posts
       (club_id,user_id,result_id,author_name,dog_name,event_name,result_date,discipline,total,source_updated_at)
     values ($1,$2,$3,'Name','Dog','Event','2026-11-09',$4,$5,now())`,
    [club, userId, resultId, level, total],
  );
}

it.each(IBGH_LEVELS)("accepts 0 to 100 for %s alongside existing THS posts", async (level) => {
  await asUser(alice, async () => {
    for (const total of [0, 94.5, 100]) await insertPost(alice, level, total, `ibgh-${total}`);
    await pg.exec(`set local request.jwt.claim.sub='${bob}'`);
    const feed = await pg.query(
      "select discipline, total::float8 as total from public.dogsports_club_posts order by total",
    );
    expect(feed.rows).toEqual([
      { discipline: level, total: 0 },
      { discipline: level, total: 94.5 },
      { discipline: level, total: 100 },
      { discipline: "FCI-VK3", total: 278.52 },
    ]);
  });
  for (const value of [-0.01, 100.01]) {
    await asUser(alice, async () => {
      await expect(insertPost(alice, level, value, "bad")).rejects.toThrow(/ibgh_total_check/);
    });
  }
});

it("still rejects unknown disciplines, missing scores and duplicate IBGH posts", async () => {
  await asUser(alice, async () => {
    await expect(insertPost(alice, "FCI-IBGH4", 50, "bad")).rejects.toThrow(/discipline_check/);
  });
  await asUser(alice, async () => {
    await expect(insertPost(alice, "FCI-IBGH1", null, "draft")).rejects.toThrow(/not-null/);
  });
  await asUser(alice, async () => {
    await insertPost(alice, "FCI-IBGH2", 90, "same");
    await expect(insertPost(alice, "FCI-IBGH2", 90, "same")).rejects.toThrow(/unique/);
  });
});

it.each(["FCI-VK1", "FCI-IBGH2"])("rejects %s posts from nonmembers", async (level) => {
  await asUser(outsider, async () => {
    await expect(insertPost(outsider, level, 95, "r")).rejects.toThrow(/row-level security/);
  });
});
it("leaving removes own posts without touching private records or other members", async () => {
  await asUser(alice, async () => {
    await pg.exec(
      `delete from public.dogsports_club_members where club_id='${club}'`,
    );
    expect(
      (await pg.query("select * from public.dogsports_club_posts")).rows,
    ).toHaveLength(0);
    await pg.exec("reset role");
    expect(
      (await pg.query("select * from public.dogsports_club_posts")).rows,
    ).toHaveLength(0);
    expect(
      (await pg.query("select * from public.dogsports_club_members")).rows,
    ).toHaveLength(1);
  });
});
it("anonymous users cannot access community tables or create clubs", async () => {
  for (const sql of [
    "select * from public.dogsports_clubs",
    "select public.dogsports_create_club('Hidden','','')",
  ]) {
    await pg.exec("begin; set local role anon;");
    try {
      await expect(pg.exec(sql)).rejects.toThrow(/permission denied/);
    } finally {
      await pg.exec("rollback");
    }
  }
});
it.each(["FCI-VK1", ...IBGH_LEVELS])("notifies only other members of %s posts until withdrawal", async level => {
  await asUser(bob, async () => {
    await insertPost(bob, level, level === "FCI-VK1" ? 260 : 96, "notify");
    expect(
      (await pg.query("select * from public.dogsports_community_events")).rows,
    ).toHaveLength(0);
    await pg.exec(`set local request.jwt.claim.sub='${alice}'`);
    expect(
      (await pg.query("select kind from public.dogsports_community_events"))
        .rows,
    ).toEqual([{ kind: "post_created" }]);
    await pg.exec(`set local request.jwt.claim.sub='${outsider}'`);
    expect((await pg.query("select * from public.dogsports_club_posts")).rows).toHaveLength(0);
    expect(
      (await pg.query("select * from public.dogsports_community_events")).rows,
    ).toHaveLength(0);
    await pg.exec(
      `set local request.jwt.claim.sub='${bob}'; delete from public.dogsports_club_posts where result_id='notify'; set local request.jwt.claim.sub='${alice}'`,
    );
    expect(
      (await pg.query("select * from public.dogsports_community_events")).rows,
    ).toHaveLength(0);
  });
});
it("announces new members only to existing members, and revokes visibility on leaving", async () => {
  await asUser(outsider, async () => {
    await pg.exec(
      `insert into public.dogsports_club_members(club_id,user_id) values('${club}','${outsider}')`,
    );
    expect(
      (await pg.query("select * from public.dogsports_community_events")).rows,
    ).toHaveLength(0);
    await pg.exec(`set local request.jwt.claim.sub='${alice}'`);
    expect(
      (await pg.query("select kind from public.dogsports_community_events"))
        .rows,
    ).toEqual([{ kind: "member_joined" }]);
    await pg.exec(
      `delete from public.dogsports_club_members where user_id='${alice}'`,
    );
    expect(
      (await pg.query("select * from public.dogsports_community_events")).rows,
    ).toHaveLength(0);
  });
});
it("persists only own read cursor and blocks client-forged notification events", async () => {
  await asUser(alice, async () => {
    await pg.exec(
      `insert into public.dogsports_notification_reads(user_id,read_through) values('${alice}',now())`,
    );
    expect(
      (await pg.query("select * from public.dogsports_notification_reads"))
        .rows,
    ).toHaveLength(1);
    await pg.exec(`set local request.jwt.claim.sub='${bob}'`);
    expect(
      (await pg.query("select * from public.dogsports_notification_reads"))
        .rows,
    ).toHaveLength(0);
    expect(
      (
        await pg.query(
          `update public.dogsports_notification_reads set read_through=now() where user_id='${alice}' returning user_id`,
        )
      ).rows,
    ).toHaveLength(0);
  });
  await asUser(bob, async () => {
    await expect(
      pg.exec(
        `insert into public.dogsports_community_events(club_id,actor_id,kind) values('${club}','${bob}','member_joined')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
  await asUser(bob, async () => {
    await expect(
      pg.exec(
        `insert into public.dogsports_notification_reads(user_id,read_through) values('${alice}',now())`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
});
