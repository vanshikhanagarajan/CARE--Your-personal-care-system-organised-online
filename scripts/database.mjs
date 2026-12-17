import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

// PostgreSQL policy harness only. Supply the roles and identity context
// normally installed by Supabase. This does not test or replace Auth.
const db = new PGlite();
const sql = s => db.exec(s);
const rows = async s => (await db.query(s)).rows;
const [a,b,shelf,routine] = Array.from({length:4},()=>crypto.randomUUID());
await sql(`create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as
$$select current_setting('request.jwt.claim.sub', true)::uuid$$;
grant usage on schema auth to authenticated;`);
for(const file of readdirSync("supabase/migrations").sort()){
  await sql(readFileSync("supabase/migrations/"+file,"utf8"));
}
assert.equal((await rows("select * from pg_tables where schemaname='public' and rowsecurity")).length,13);
await sql("set role anon");
await assert.rejects(sql("select * from user_profiles"),{code:"42501"});
const identity = id => sql(`set role authenticated; set request.jwt.claim.sub='${id}'`);
await identity(a);
await assert.rejects(sql("select care_ingest('product','[]')"),{code:"42501"});
assert.equal((await rows("select * from categories where parent_slug is null")).length,5);
await sql(`select save_profile('A','{}','{one}','{}');
select save_profile('Edited','{"skinType":"dry"}','{}','{two}');
insert into user_products(id,user_id,custom_name,custom_barcode) values ('${shelf}','${a}','SQL fixture','001');
insert into routines(id,user_id,period) values ('${routine}','${a}','morning');
insert into routine_steps values ('${a}','${routine}',1,'${shelf}');`);
await assert.rejects(sql("select save_profile('Rollback','{}','{}','{\"\"}')"),{code:"23514"});
assert.deepEqual(await rows("select full_name,preferences from user_profiles"),[{full_name:"Edited",preferences:{skinType:"dry"}}]);
assert.deepEqual(await rows("select label from user_exclusions"),[{label:"two"}]);
assert.equal((await rows("select custom_barcode from user_products"))[0].custom_barcode,"001");
await identity(b);
for(const t of ["user_profiles","user_exclusions","user_products","routines","routine_steps"]){
  assert.deepEqual(await rows("select * from "+t),[]);
  assert.deepEqual(await rows("delete from "+t+" returning *"),[]);
}
assert.deepEqual(await rows("update user_profiles set full_name='Forbidden' returning *"),[]);
await assert.rejects(sql(`insert into user_profiles(user_id,full_name) values ('${a}','Forbidden')`),{code:"42501"});
await assert.rejects(sql("delete from categories"),{code:"42501"});
await sql(`select save_profile('B','{}','{}','{}'); insert into routines(user_id,period) values ('${b}','weekly')`);
await assert.rejects(sql(`insert into routine_steps select user_id,id,1,'${shelf}' from routines`),{code:"23503"});
await identity(a);
assert.equal((await rows("select full_name from user_profiles"))[0].full_name,"Edited");
await db.close();
console.log("PostgreSQL migrations, profile create/read/update, rollback, RLS and composite FK checks passed");
