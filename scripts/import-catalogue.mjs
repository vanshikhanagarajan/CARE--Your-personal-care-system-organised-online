import { writeFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import { selection } from "./selection.mjs";
import { classify } from "../src/lib/subcategories.ts";
import { fromEU } from "./references.mjs";
import { byCode } from "../src/server/catalogue/beauty.ts";
import { compound, confirmedMatch } from "../src/server/catalogue/compound.ts";
import { writer, ingest } from "../src/server/catalogue/write.ts";

const db = writer();
const apply = process.argv.includes("--apply");
if (apply) {
  const current = await db.from("products").select("barcode").not("seed_position","is",null);
  const previous = new Set(Object.values(selection).flat().map(([code])=>code));
  if (current.error || current.data.some(p=>!previous.has(p.barcode)))
    throw new Error("Legacy import blocked. The active demo selection differs or could not be verified.");
}
const key = s=>s.trim().replace(/\s+/g," ").toLowerCase();
const plan = Object.entries(selection).flatMap(([category,pairs])=>
  pairs.map(([barcode,slug])=>({category,barcode,slug})));
const checked = result => {
  if(result.error) throw new Error("Database error "+result.error.code);
  return result.data;
};
if(new Set(plan.map(p=>p.barcode)).size!==30 || Object.values(selection).some(a=>a.length!==6))
  throw new Error("Selection must have six unique products per category");
const products = [];
let failed = 0;
for(const [i,entry] of plan.entries()){
  const {barcode,category,slug} = entry;
  try {
    const p = await byCode(barcode);
    const checksum = [...barcode].reverse().reduce((t,d,j)=>t+Number(d)*(j%2?3:1),0);
    if(!p?.brand || !p.ingredient_text || !p.labels.length || !p.image_url || checksum%10)
      throw new Error("Record needs review");
    products.push({...p,category_slug:slug,category,seed_position:i+1});
  } catch(e) { failed++; console.error(barcode,e.message); }
  await pause(700);
}
console.log("Validated",products.length,"errors",failed);
if(failed) throw new Error("Aborted before writing");
const glossary = await fromEU();
const labels = new Set(products.flatMap(p=>p.labels.map(key)));
const match = glossary.filter(r=>labels.has(key(r.inci_name)));
console.log("EU matches",match.length);
if(!apply){console.log("Dry run. Add --apply to persist.");process.exit(0);}
const existing = checked(await db.from("products").select("id,barcode,seed_position,ingredient_text,verification_status").in("barcode",plan.map(p=>p.barcode)));
for(const row of existing) {
  const item = products.find(p=>p.barcode===row.barcode);
  if(row.ingredient_text!==item.ingredient_text || row.verification_status==="manufacturer_verified")
    throw new Error("Existing product differs. Review before updating "+row.barcode);
}
const known = new Set(checked(await db.from("ingredients").select("inci_name").limit(1000)).map(r=>key(r.inci_name)));
const missing = match.filter(r=>!known.has(key(r.inci_name)));
for(let i=0;i<missing.length;i+=100) await ingest(db,"reference",missing.slice(i,i+100));
console.log("New glossary entries",missing.length);
const fresh = products.filter(p=>!existing.some(r=>r.barcode===p.barcode));
if(fresh.length) await ingest(db,"product",fresh);
console.log("New products",fresh.length,"existing skipped",existing.length);
for(const p of products){
  if(existing.some(row=>row.barcode===p.barcode && row.seed_position===p.seed_position)) continue;
  const {size_text,description,category_slug,seed_position}=p;
  checked(await db.from("products").update({category_slug,size_text,description,seed_position,verification_status:"source_checked"})
    .eq("barcode",p.barcode).select("id").single());
}
// Independent identifier checks against NIST Chemistry WebBook. No bulk synonym import.
for(const [name,cas] of [["GLYCERIN","56-81-5"],["CITRIC ACID","77-92-9"],["SODIUM CHLORIDE","7647-14-5"]]){
  const row = checked(await db.from("ingredients").select("id,pubchem_cid,cas_number").ilike("inci_name",name).single());
  if(row.pubchem_cid) continue;
  const source_url = "https://webbook.nist.gov/cgi/cbook.cgi?ID=C"+cas.replaceAll("-","");
  const html = await (await fetch(source_url,{signal:AbortSignal.timeout(18000)})).text();
  if(!html.includes(cas)||!html.toUpperCase().includes(name)|| (row.cas_number && row.cas_number!==cas))
    throw new Error("Check independent evidence for "+name);
  const candidate = await compound(name);
  if(!confirmedMatch(candidate,name,cas)) throw new Error("Unconfirmed "+name);
  if(!row.cas_number) await ingest(db,"reference",[{inci_name:name,cas_number:cas,source:"NIST Chemistry WebBook",
    aliases:[],origin:"https://webbook.nist.gov",license:"CAS identity cross-check only. NIST SRD rights reserved.",
    source_url,retrieved_at:new Date().toISOString()}]);
  const {synonyms,...identity}=candidate;
  await ingest(db,"compound",[{...identity,status:"confirmed",ingredient_id:row.id}]);
  await pause(1100);
}
const rows=checked(await db.from("products").select("*,product_source_records(external_id,source_url,retrieved_at,data_sources(name)),product_ingredients(position,label_text,ingredients(inci_name,pubchem_cid))")
  .not("seed_position","is",null).order("seed_position"));
if(rows.length!==30) throw new Error("Unexpected hosted total");
const canonical=new Set(),raw=new Set(),enriched=new Set();
let links=0,unresolved=0;
const exported = rows.map((p,i)=>{
  const {category,barcode,slug}=plan[i];
  if(p.barcode!==barcode || p.category_slug!==slug || !p.product_source_records.length ||
    p.product_ingredients.length!==products[i].labels.length) throw new Error("Recheck "+barcode);
  const normalized=p.product_ingredients.sort((a,b)=>a.position-b.position).map(r=>{
    links++;raw.add(key(r.label_text));
    if(r.ingredients)canonical.add(r.ingredients.inci_name); else unresolved++;
    if(r.ingredients?.pubchem_cid)enriched.add(r.ingredients.inci_name);
    return {position:r.position,label:r.label_text,eu_label:r.ingredients?.inci_name??null};
  });
  const {product_ingredients,...record}=p;
  return {...record,category,subcategory:classify(barcode,slug),normalized};
});
const totals={products:rows.length,barcodes:rows.filter(p=>p.barcode).length,india:rows.filter(p=>p.markets.includes("en:india")).length,
  lists:rows.filter(p=>p.ingredient_text).length,images:rows.filter(p=>p.image_url).length,links,uniqueLabels:raw.size,euMatches:canonical.size,unresolvedLinks:unresolved,pubchem:enriched.size};
const credit="Open Beauty Facts contributors, https://world.openbeautyfacts.org/data (ODbL 1.0, contents DbCL). Image links only, CC BY-SA 3.0 and packaging rights apply. CARE categories and matching added. EU label references from Decision (EU) 2025/1175, https://eur-lex.europa.eu/eli/dec_impl/2025/1175/oj/eng. See DATA_SOURCES.md.";
await writeFile("products_seed_30.json",JSON.stringify({credit,totals,products:exported},null,2)+"\n");
const report=["# CARE catalogue verification","",credit,"","Source checks verify record presence, label text and barcode checksum. They do not verify package accuracy or completeness.","",
  "| Category | Subcategory | Product | Barcode | Label entries | India tag | Source |","|---|---|---|---|---:|---|---|",
  ...exported.map(p=>["",p.category,p.subcategory,p.brand+" "+p.name,"`"+p.barcode+"`",p.normalized.length,p.markets.includes("en:india")?"Yes":"No","[Open Beauty Facts]("+p.product_source_records[0].source_url+")",""].join(" | ")),
  "","## Hosted counts","",...Object.entries(totals).map(([k,v])=>"- "+k+" — "+v)];
await writeFile("CATALOGUE_VERIFICATION.md",report.join("\n")+"\n");
console.log(totals);
