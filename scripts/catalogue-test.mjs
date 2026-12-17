import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { byCode, searchBeauty, splitLabel } from "../src/server/catalogue/beauty.ts";
import { compound, confirmedMatch } from "../src/server/catalogue/compound.ts";
import { request } from "../src/server/catalogue/http.ts";
import { fromEU } from "./references.mjs";

const db = new PGlite();
await db.exec(`create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select null::uuid$$;`);
for(const file of readdirSync("supabase/migrations").sort())
  await db.exec(readFileSync("supabase/migrations/"+file,"utf8"));
await db.exec("set role authenticated");
await assert.rejects(db.exec("select care_ingest('reference','[]')"),{code:"42501"});
await db.exec("set role service_role");
const put = async (kind,records) => (await db.query("select care_ingest($1,$2::jsonb) id",[kind,JSON.stringify(records)])).rows[0].id;
const query = async sql => (await db.query(sql)).rows;
const [p,empty,unknown,results,c,glossary] = await Promise.all([
  byCode("42164104"),byCode("4005900890504"),byCode("9999999999994"),
  searchBeauty("creme","nivea"),compound("glycerin"),fromEU()
]);
assert(p?.labels.length && p.ingredient_text);
assert(empty && !empty.labels.length);
assert.equal(unknown,null);
assert(results.some(r=>r.barcode===p.barcode));
assert.deepEqual(splitLabel("Aqua, 1,2-Hexanediol, Parfum (a, b)"),["Aqua","1,2-Hexanediol","Parfum (a, b)"]);
assert.equal(c.cid,753);
assert.equal(confirmedMatch(c,"GLYCERIN",null),false);
assert.equal((await compound("Parfum")).status,"unresolved_mixture");
const ref = glossary.find(row=>row.inci_name==="GLYCERIN");
console.log("Live data",p.name,p.barcode,p.labels.length,empty.name,empty.labels.length,results.length,"results",c.cid,c.chemical.MolecularFormula,glossary.length,"EU rows");
const pid = await put("product",[p,empty]);
assert.equal(await put("product",[p]),pid);
assert.equal((await query("select * from product_source_records")).length,2);
const id = await put("reference",[ref]);
assert.equal(await put("reference",[{...ref,inci_name:"  glycerin  "}]),id);
assert.equal((await query("select * from product_ingredients where ingredient_id is not null"))[0].ingredient_id,id);
// Use the independently inspected CID and synonym only as an isolated database test.
const alias = c.synonyms.find(x=>x.toLowerCase()==="glycerol");
assert(alias);
await put("reference",[{...ref,aliases:[alias],source:c.source,source_url:c.source_url,origin:c.origin,license:c.license,retrieved_at:c.retrieved_at}]);
assert.equal((await query("select care_match(' GLYCEROL ') id"))[0].id,id);
await put("compound",[{...c,ingredient_id:id}]);
assert.equal((await query("select pubchem_cid from ingredients"))[0].pubchem_cid,753);
assert.equal((await query("select * from product_ingredients")).length,p.labels.length);
assert.equal((await query("select * from ingredients")).length,1);
await assert.rejects(request("https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/753/cids/JSON","pubchem",1),{status:504});
await db.close();
console.log("PASS: live provider cases, timeout, roles, imports, alias resolution, relinking, duplicates and provenance");
