import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
test("Postgres policies, category protection, visibility, pricing, model changes and storage writes", async () => {
  const pg = new PGlite();
  const run = (q) => pg.exec(q);
  const one = async (q) => (await pg.query(q)).rows[0];
  await run(`create role anon; create role authenticated; create schema auth; create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.user_id',true)::uuid $$;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated; grant all on storage.objects to authenticated;`);
  await run(fs.readFileSync("supabase/migrations/001_menu.sql", "utf8"));
  const admin =
    "set role authenticated;set request.user_id='00000000-0000-0000-0000-000000000001';";
  const add = "insert into categories(name) values('Cakes')";
  const asset =
    "insert into storage.objects values('menu-assets','food-models/glb/abc.glb')";
  await run(
    "insert into auth.users values('00000000-0000-0000-0000-000000000001'); insert into private.menu_admins select id from auth.users; set role anon;",
  );
  await assert.rejects(run(add), /permission denied/);
  await run("set role authenticated");
  await assert.rejects(run(add), /row-level security/);
  await assert.rejects(run(asset), /row-level security/);
  await run(admin + add + ";" + asset);
  await assert.rejects(
    run(asset.replace("abc.glb", "abc.exe")),
    /row-level security/,
  );
  await run(
    "insert into food_items(category_id,name,price,image_url,model_glb_url,width_cm,height_cm,depth_cm) select id,'Slice',50,'https://cb/p.jpg','https://cb/a.glb',10,8,9 from categories",
  );
  await assert.rejects(run("delete from categories"), /foreign key/);
  for (const col of ["price", "depth_cm", "height_cm", "width_cm"])
    await assert.rejects(
      run("update food_items set " + col + "=0"),
      /check constraint/,
    );
  await run("set role anon");
  assert.equal(await one("select * from food_items"), undefined);
  await run(
    admin +
      "update food_items set is_available=true,price=89,model_glb_url='https://cb/b.glb';set role anon;",
  );
  assert.deepEqual(
    await one("select price::int,model_glb_url from food_items"),
    { price: 89, model_glb_url: "https://cb/b.glb" },
  );
  await run(admin + "update categories set is_active=false;set role anon");
  assert.equal(await one("select * from food_items"), undefined);
  assert.equal(await one("select * from categories"), undefined);
  await run(admin + "delete from food_items; delete from categories");
  await pg.close();
});
