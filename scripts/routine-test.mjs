import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "../src/lib/eligibility.ts";
import { fallback, validatePlan } from "../src/lib/routine.ts";
import { generatePlan, buildProposal } from "../src/lib/planner.ts";

const records=JSON.parse(readFileSync("scripts/product-evidence.json","utf8"));
const reviews=JSON.parse(readFileSync("scripts/reviewed-variants.json","utf8"));
const empty={preferences:{},exclusions:[]};
const input=n=>({slot:n,category:n<=6?"skincare":"haircare",item:records[n-1],id:crypto.randomUUID(),
  source:records[n-1].source,instructions:reviews[n-1].directions,label:records[n-1].label,
  aliases:[],materials:null,unresolved:false,review:"brand-reported list"});
const options=[1,2,4,5,6,8,9,11].map(input);
const pick=p=>options.map(row=>assess(row,p));
const dry=pick({preferences:{skinType:"dry",hairType:"dry"},exclusions:[]});
const oily=pick({preferences:{skinType:"oily",hairType:"blonde"},exclusions:[]});
const ids=arr=>fallback(arr).map(s=>s.id);
assert.deepEqual(fallback([]),[]);
assert(ids(oily).includes(options[3].id)&&!ids(oily).includes(options[2].id));
assert(ids(dry).includes(options[7].id)&&!ids(dry).includes(options[5].id));
assert(ids(oily).includes(options[5].id)&&!ids(oily).includes(options[7].id));
assert(assess(input(1),{preferences:{},exclusions:["Glycerol"]}).blocked);
assert(assess(input(1),{preferences:{},exclusions:["Glycerol"]},true).blocked);
const unclear={...input(1),unresolved:true};
assert(!assess(unclear,{preferences:{},exclusions:["None","N/A"]}).blocked);
assert(assess(unclear,{preferences:{},exclusions:["Latex"]}).reviewable);
assert(assess(unclear,{preferences:{},exclusions:["Latex"]},true).confirmed);
const brush={...input(1),slot:null,source:null,category:"oral-care",instructions:null,item:{category_slug:"toothbrush",name:"Colgate Slim Soft Toothbrush"},label:null};
assert.equal(fallback([assess(brush,empty)]).length,2);
assert(assess(brush,{preferences:{},exclusions:["Latex"]}).reviewable);
assert(assess(input(1),{preferences:{fragrance:"fragrance-free"},exclusions:[]}).blocked);
assert(assess(input(5),{preferences:{},exclusions:["Sesame"]}).blocked);
assert(assess({...input(5),label:null},empty).blocked);
assert(assess({...input(5),unresolved:true},{preferences:{},exclusions:["unknown"]}).blocked);
assert(assess(input(2),{preferences:{skinSensitivity:"reactive"},exclusions:[]}).blocked);
const one=fallback(dry)[0];
for(const forged of [{id:crypto.randomUUID()},{instruction:3},{days:["Mon"]},{period:"weekly"},{reminder:"x".repeat(161)}])
 assert.throws(()=>validatePlan(dry,[{...one,...forged}]));
assert.throws(()=>validatePlan(dry,[one,one]));
assert.throws(()=>validatePlan([], [one]));
const proposal={picks:[...new Set(ids(dry))].map(id=>({id,explanation:"purpose"}))};
assert.deepEqual(buildProposal(dry,proposal).map(x=>x.id),ids(dry));
assert.equal((await generatePlan(dry,async()=>proposal)).method,"assisted");
for(const ask of [undefined,async()=>{throw Error("quota")},async()=>{throw Error("timeout")},async()=>({picks:[]}),
 async()=>({...proposal,picks:[...proposal.picks,{id:crypto.randomUUID(),explanation:"purpose"}]}),
 async()=>({picks:[{id:one.id,explanation:"medical advice"}]})]){
 const r=await generatePlan(dry,ask);
 assert.equal(r.method,"rules");assert.deepEqual(r.drafts,fallback(dry));
}
const restricted=dry.map(c=>c.id===one.id?{...c,blocked:"excluded"}:c);
assert.throws(()=>buildProposal(restricted,proposal));
console.log("PASS: profile changes, exclusions, incomplete records, overlapping roles, stale shelf, invalid edits, structured selection, fallback and error cases");
