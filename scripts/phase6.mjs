import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import sharp from "sharp";
import {createHash} from "node:crypto";
import {writer,ingest} from "../src/server/catalogue/write.ts";
import {request} from "../src/server/catalogue/http.ts";
import {compound,confirmedMatch} from "../src/server/catalogue/compound.ts";
import {splitLabel} from "../src/lib/label.ts";
import {fromEU} from "./references.mjs";

const db=writer(),apply=process.argv.includes("--apply");
const json=name=>JSON.parse(readFileSync("scripts/"+name+".json","utf8"));
const records=json("product-evidence"),reviews=json("reviewed-variants");
const key=s=>s.trim().toLowerCase().replace(/\s+/g," ");
const get=async query=>{const {error,data}=await query;if(error)throw Error(error.code+" "+error.message);return data};
const products=await get(db.from("products").select("*").not("seed_position","is",null).order("seed_position"));
assert.equal(products.length,30);
const labels=new Set(),images=new Map();
const community=new Set([1,9,11,18,20]);
const reviewedImages=new Set([1,5,6,8,9,10,11,18,22]);
const conflict=new Set([10,14,18,19,21]);
const clean=s=>s.replace(/\.$/,"").replace(/^Aqua \/ Water( \/ Eau)?$/i,"Aqua").replace(/^Parfum \/ Fragrance$/i,"Parfum")
 .replace(/^(CI \d{5}) \/ .+$/i,"$1").replace(/^Brilliant Blue FCF C.I. No. 42090$/,"CI 42090")
 .replace(/ \((Shea|Rice|Sake|Sunflower|Sakura|Mango|Mulberry|Licorice|Rose|Mandarin|Kakadu Plum|Aloe Vera|Chia|Kokum|NOVAMIN)\)/gi,"")
 .replace(" / Coconut Oil","").replace(" / Mallow Flower Extract","").replace("C H L O R I D E","Chloride")
 .replace(/^Methyl Paraben$/i,"Methylparaben");
for(const [i,p] of products.entries()){
  const r=records[i],v=reviews[i],n=i+1;
  assert(p.id===r.id&&p.name===r.name&&p.brand===r.brand&&p.seed_position===n);
  assert(!p.barcode||p.barcode===v.code);assert(!p.ingredient_text||p.ingredient_text===r.label);
  if(v.code)assert.equal([...v.code].reverse().reduce((s,d,i)=>s+Number(d)*(i%2?3:1),0)%10,0);
  if(v.obf){
    const record=await request("https://world.openbeautyfacts.org/api/v2/product/"+v.obf+".json","barcode");
    assert.equal(record?.product?.code,v.obf);
    if(community.has(n))assert.equal(record.product.ingredients_text,r.label);
    if(reviewedImages.has(n)){
      const url=record.product.image_url;
      assert(url.startsWith("https://images.openbeautyfacts.org/"));
      const res=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:"error"});
      assert(res.ok);
      const buffer=Buffer.from(await res.arrayBuffer());
      assert((await sharp(buffer).metadata()).width>80);
      assert.equal(createHash("sha256").update(buffer).digest("hex"),v.imageHash,"Changed image requires new visual review");
      images.set(n,url);
    }
  }
  r.tokens=r.label?splitLabel(r.label.replaceAll(" • ",", ")):[];
  r.tokens.forEach(x=>labels.add(key(clean(x))));
}
const glossary=await fromEU();
const source="https://publications.europa.eu/resource/cellar/db30de80-11f8-4358-b1d6-e38d6cf96625.0005.03/DOC_1";
const response=await fetch(source,{signal:AbortSignal.timeout(60000)});
assert(response.ok);
const html=await response.text();
const history=new Map();
for(const [tr] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)){
  const cells=tr.split("</td>").map(s=>s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim());
  if(cells.length!==9 || !cells[7] || !/^[a-z /-]+$/i.test(cells[7]))continue;
  const k=key(cells[0]);
  if(history.has(k)){history.set(k,null);continue}
  history.set(k,cells);
}
assert(history.get("glycerin"));
const names=new Map(glossary.map(r=>[key(r.inci_name),r]));
const aliases=new Map([["water","aqua"],["purified water","aqua"],["fragrance","parfum"],["perfume","parfum"]]);
const targets=new Set([...labels].map(k=>aliases.get(k)??k).filter(k=>names.has(k)));
const ref=await get(db.from("ingredients").select("id,inci_name,pubchem_cid,cosmetic_functions,cas_number"));
const known=new Map(ref.map(r=>[key(r.inci_name),r]));
const missing=[...targets].filter(k=>!known.has(k)).map(k=>names.get(k));
const functions=[];
for(const k of targets){
  const row=history.get(k);if(!row||known.get(k)?.cosmetic_functions.length)continue;
  functions.push({inci_name:names.get(k).inci_name,source:"EU historical cosmetic inventory 2006/257/EC",
    source_url:source,origin:"https://publications.europa.eu",license:"EU official journal, historical functions only. Superseded inventory.",
    retrieved_at:new Date().toISOString(),functions:row[7].split("/").map(s=>s.trim()).filter(Boolean),
    aliases:k==="aqua"?["Water"]:k==="parfum"?["Fragrance","Perfume"]:[],
    cas_number:/^\d{2,7}-\d\d-\d$/.test(row[3])?row[3]:undefined,ec_number:/^\d{3}-\d\d\d-\d$/.test(row[4])?row[4]:undefined});
}
console.log("Validated",products.length,"images",images.size,"new references",missing.length,"function rows",functions.length);
if(!apply)process.exit(0);
for(const rows of [missing,functions])for(let i=0;i<rows.length;i+=80)await ingest(db,"reference",rows.slice(i,i+80));
const ingredientRows=await get(db.from("ingredients").select("id,inci_name,cas_number,cosmetic_functions,pubchem_cid"));
const canonical=new Map(ingredientRows.map(r=>[key(r.inci_name),r]));
const confirmed=[];
for(const k of ["niacinamide","urea","sodium benzoate","salicylic acid","lactic acid","limonene","caffeine","panthenol","sorbitol","citric acid","glycerin","sodium chloride","phenoxyethanol","sodium hydroxide","sodium citrate","sodium fluoride","benzyl alcohol"]){
  const item=canonical.get(k);
  if(!targets.has(k)||!item?.cas_number)continue;
  if(!item.pubchem_cid){
    const c=await compound(k);
    if(confirmedMatch(c,k,item.cas_number)){
      const {synonyms,...identity}=c;
      await ingest(db,"compound",[{...identity,ingredient_id:item.id,status:"confirmed"}]);
      item.pubchem_cid=c.cid;
    }
    await new Promise(r=>setTimeout(r,1150));
  }
  if(item.pubchem_cid)confirmed.push(k);
}
console.log("CID matches",confirmed.length);
const report=["# CARE product verification","", "The 30 approved UUIDs are unchanged. All dates below are UTC. A name match or barcode association does not verify a complete formula. Sources identify Indian listings unless explicitly noted. Package checks remain necessary.","",
  "Open Beauty Facts contributors supply all accepted photos under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [ODbL and DbCL conditions](https://world.openbeautyfacts.org/data) apply to the records. Packaging rights remain with their owners. Links only. No brand or retailer photograph is redistributed.","",
  "Ingredient functions come from the [historical EU inventory]("+source+") matched by exact current EU glossary name. They describe possible cosmetic uses, not a current CosIng assessment. PubChem matches in this selection include "+confirmed.join(", ")+".",""];
let links=0,unresolved=0;
for(const [i,p] of products.entries()){
  const n=i+1,r=records[i],v=reviews[i],img=images.get(n)??null;
  const obf=v.obf?"https://world.openbeautyfacts.org/product/"+v.obf:null;
  const photoBlock=({2:"US photograph with a different label list",7:"Oil not pictured in matching OBF results",14:"Aqua scent unconfirmed and Flora conflict",16:"OBF photograph is a 5% wash",19:"Product spelling and variant unresolved",20:"Indian photograph is the rear panel",21:"Advanced Health artwork and multipack ambiguity",23:"Only charcoal or travel variants",24:"Waxed and unwaxed variants unresolved",29:"No confirmed Plush tampon product"})[n]??"No matching licensed OBF front found";
  const imageStatus=img?(n===22?"UK 1 L reference photo only":n===8?"European pack, matching India SKU":"Front visually checked"):photoBlock+". No alternate image rights established.";
  const codeStatus=!v.code?"missing":v.obf===v.code&&!conflict.has(n)?"cross-checked":"source-reported";
  const ingredients=p.ingredient_applicability==="not_applicable"?"not applicable":!r.label?"missing":conflict.has(n)?"conflicting":community.has(n)?"community transcription":n===22?"retailer-reported list":"brand-reported list";
  const status=[19,29].includes(n)?"identity unresolved":conflict.has(n)?"conflicting":"partial";
  const evidence={status,ingredients,note:v.note,reviewed:r.retrieved,barcode:codeStatus,listing:r.source,comparison:v.comparison,
    imageStatus,photoSource:img?obf:null,imageDate:img?new Date().toISOString():null,photoCredit:img?"Open Beauty Facts contributors · CC BY-SA 3.0":null};
  const sources=[r.source,v.comparison,obf].filter(Boolean);
  let recordId;
  for(const url of sources){
    const provider=new URL(url).hostname;
    let sourceId=(await get(db.from("data_sources").select("id").eq("name",url===obf?"Open Beauty Facts":provider).maybeSingle()))?.id;
    if(!sourceId)sourceId=(await get(db.from("data_sources").insert({name:provider,url:new URL(url).origin,license_notes:"Factual reference only. No image redistribution permission assumed."}).select("id").single())).id;
    const query=db.from("product_source_records");
    const existing=await get(query.select("id").eq("product_id",p.id).eq("source_url",url).limit(1));
    const id=existing[0]?.id??(await get(query.insert({product_id:p.id,source_id:sourceId,source_url:url,external_id:url===obf?v.obf:null,retrieved_at:r.retrieved}).select("id").single())).id;
    if(url===(community.has(n)?obf:n===22?v.comparison:r.source))recordId=id;
  }
  const unknown=[],relations=r.tokens.map((label_text,j)=>{
    const k=key(clean(label_text));
    const entry=canonical.get(aliases.get(k)??k);
    if(!entry)unknown.push(label_text);
    return {product_id:p.id,position:j+1,label_text,source_record_id:recordId,ingredient_id:entry?.id??null};
  });
  const prior=await get(db.from("product_ingredients").select("position,label_text").eq("product_id",p.id));
  assert(prior.every(row=>relations[row.position-1]?.label_text===row.label_text));
  if(relations.length)await get(db.from("product_ingredients").upsert(relations,{onConflict:"product_id,position"}));
  links+=relations.length;unresolved+=unknown.length;
  const patch={evidence,ingredient_text:r.label,image_url:img,barcode:v.code,size_text:v.size,manufacturer_instructions:v.directions,
    markets:[19,29].includes(n)?[]:["en:india"],verification_status:status==="partial"?"source_checked":"unreviewed"};
  await get(db.from("products").update(patch).eq("id",p.id).eq("seed_position",n).select("id").single());
  report.push("## "+n+". "+p.brand+" "+p.name,"", "ID `"+p.id+"` · "+p.category_slug+" · "+status+" · "+r.retrieved.slice(0,10),
    "",v.note,"","- Size "+(v.size??"unknown")+" · Barcode "+(v.code??"withheld")+" ("+codeStatus+")",
    "- Ingredients — "+ingredients+" · "+relations.length+" entries · "+unknown.length+" unresolved",
    "- Directions — "+(v.directions??"No confirmed schedule. See the exact pack."),
    "- [Listing or comparison]("+r.source+")"+(v.comparison?" · [Variant reference]("+v.comparison+")":"")+(obf?" · [OBF]("+obf+")":""),
    "- Image — "+imageStatus+(img?" · [Photo]("+img+") · "+evidence.imageDate.slice(0,10):""),
    ...(unknown.length?["- Unresolved — "+unknown.join(" · ")]:[]),"");
}
report.push("## Coverage","",links+" ordered label entries, "+unresolved+" unresolved. "+images.size+" reviewed images. No complete product independently certified.");
report.splice(1,0,"","On 17 December 2026, 24 records were partial, four had conflicts and two had unresolved identities. Seven barcodes were cross-checked and three were source-reported only. Sixteen lists were preserved without independent confirmation of completeness. Nine photos decoded in Chrome. The other 21 lack an approved matching image. The sections below cover skincare (1–6), haircare (7–12), body care (13–18), oral care (19–24) and personal hygiene (25–30).");
writeFileSync("PRODUCT_VERIFICATION.md",report.join("\n"));
console.log({links,unresolved});
