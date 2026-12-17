// Read-only comparison of the live catalogue with a local run of the approved seed.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync,readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { writer } from "../src/server/catalogue/write.ts";

const local=new PGlite();
await local.exec("create schema auth; create role authenticated; create role anon; create role service_role bypassrls; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select null::uuid$$");
for(const file of readdirSync("supabase/migrations").sort())
  await local.exec(readFileSync("supabase/migrations/"+file,"utf8"));
await local.exec(readFileSync("supabase/seeds/demo_30.sql","utf8"));
const fields="id,seed_position,brand,name,category_slug,ingredient_applicability";
const expected=(await local.query("select "+fields+" from products order by seed_position")).rows;
await local.close();
const client=writer();
const prior=JSON.parse(readFileSync("products_seed_30.json","utf8")).products;
const active=await client.from("products").select(fields).not("seed_position","is",null).order("seed_position");
if(active.error)throw new Error(active.error.code);
if(active.data.every((p,i)=>prior[i]?.id===p.id)&&active.data.length===30){
  console.log("Previous selection still active");process.exit(2);
}
assert.deepEqual(active.data,expected);
const retained=await client.from("products").select("id,name,barcode,seed_position").in("id",prior.map(p=>p.id));
assert.equal(retained.data?.length,30);
assert(prior.every(p=>retained.data.some(r=>r.id===p.id&&r.name===p.name&&r.barcode===p.barcode&&r.seed_position===null)));
console.log("Verified all 30 approved demo variants and 30 preserved previous records.");
