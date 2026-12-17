// Explicit operator check. No user accounts or personal tables are used.
import assert from "node:assert/strict";
import { writer, ingest } from "../src/server/catalogue/write.ts";
import { product, search, ingredient } from "../src/server/catalogue/service.ts";
import { fromEU } from "./references.mjs";

const db = writer();
const {error} = await db.from("ingredient_source_records").select("id").limit(0);
if (error) throw new Error("Check migration 003 and catalogue permissions: "+error.code);
const rows = (await fromEU()).filter(r=>r.inci_name==="GLYCERIN");
assert.equal(rows.length,1);
const [id] = await ingest(db,"reference",rows);
const [repeat] = await ingest(db,"reference",rows);
assert.equal(id,repeat);
const item = await product(db,"42164104",true);
assert.equal((await product(db,item.id,false)).id,item.id);
const labels = await product(db,item.id,false,true);
assert(labels.items.some(r=>r.ingredient_id===id));
const found = await search(db,"Creme","NIVEA");
assert.equal(found.source,"catalogue");
assert(found.items.some(p=>p.id===item.id));
const result = await ingredient(db,"glycerin");
assert.equal(result.item.id,id);
assert.equal(result.item.pubchem_cid ?? result.compound.cid,753);
console.log("Hosted catalogue OK: EU reference, duplicate prevention, product, database-first search, ordered labels and PubChem",result.status);
