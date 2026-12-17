// Offline only. No environment file, Supabase session or network access.
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync,readdirSync } from "node:fs";
const db = new PGlite();
const read = name=>readFileSync(name,"utf8");
const seed=read("supabase/seeds/demo_30.sql");
const old=JSON.parse(read("products_seed_30.json")).products;
const rows=async sql=>(await db.query(sql)).rows;
const owner=crypto.randomUUID();
await db.exec(`create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select '${owner}'::uuid$$;
insert into auth.users values ('${owner}');`);
for(const f of readdirSync("supabase/migrations").sort())await db.exec(read("supabase/migrations/"+f));
for(const p of old)await db.query("insert into products(id,name,brand,barcode,category_slug,seed_position) values($1,$2,$3,$4,$5,$6)",
  [p.id,p.name,p.brand,p.barcode,p.category_slug,p.seed_position]);
await db.exec(`insert into user_profiles(user_id,full_name) values ('${owner}','Offline check');
insert into user_products(user_id,product_id,notes) values ('${owner}','${old[0].id}','keep');
insert into user_products(user_id,custom_name) values ('${owner}','Private entry');
insert into routines(user_id,period) values ('${owner}','morning');
insert into routine_steps(user_id,routine_id,position,user_product_id)
 select r.user_id,r.id,1,u.id from routines r,user_products u where u.product_id is not null;`);
const snapshot=()=>rows(`select (select jsonb_agg(to_jsonb(u) order by u.id) from user_products u) as shelf,
 (select jsonb_agg(p) from user_profiles p) as profiles, (select jsonb_agg(s) from routine_steps s) as steps,
 (select jsonb_agg(r) from routines r) as routines`);
const before=await snapshot();
await db.exec(seed);
const active=()=>rows("select * from products where seed_position is not null order by seed_position");
const first=await active();
assert.equal(first.length,30);
assert(first.every(p=>!p.barcode && !p.ingredient_text && !p.image_url && p.verification_status==="unreviewed"));
assert.equal(first.filter(p=>p.ingredient_applicability==="not_applicable").length,6);
await db.exec(seed);
assert.deepEqual(await active(),first);
assert.deepEqual(await snapshot(),before);
const retired=await rows("select id,name,barcode from products where seed_position is null order by barcode");
assert.deepEqual(retired,old.map(({id,name,barcode})=>({id,name,barcode})).sort((a,b)=>a.barcode.localeCompare(b.barcode)));
await db.exec("update products set seed_position=null where seed_position=1; insert into products(name,seed_position) values('Conflict guard test',1)");
await assert.rejects(db.exec(seed),/Unknown demo membership/);
await db.exec("rollback");
assert.equal((await active())[0].name,"Conflict guard test");
await db.close();
console.log("Offline PASS: five groups of six, repeat IDs, all old records, private shelf, profile, routine and conflict rollback");
