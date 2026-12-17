import { z } from "zod";
import type { Item } from "./shelf";

export const periods=["morning","evening","weekly"] as const;
export const weekdays=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"] as const;
export const groups={"skincare":"Skincare","haircare":"Haircare","body-care":"Body Care","oral-care":"Oral Care","personal-hygiene":"Personal Hygiene"};
export type Period=typeof periods[number];
export type Day=typeof weekdays[number];
export type Group=keyof typeof groups;
export type Choice={
  id:string;item:Item;category:Group;purpose:string;periods:Period[];rank:number;
  directions:string[];min:number;max:number;optional:boolean;reason:string;alternative:string;
  warnings:string[];blocked:string;source:string|null;score:number;reviewable?:boolean;confirmed?:boolean;
};
export const draft=z.object({
  id:z.uuid(),period:z.enum(periods),days:z.array(z.enum(weekdays)).min(1).max(7),
  instruction:z.number().int().min(0).max(1),reminder:z.string().trim().max(160),rationale:z.enum(["purpose","preference"])
}).strict();
export type Draft=z.infer<typeof draft>;
export type Step=Draft & {category:Group;instructions:string;frequency:string;reason:string;warnings:string[];position:number};
export const plan=z.array(draft).max(150);
export const methods=z.enum(["rules","assisted","edited"]);
export type Method=z.infer<typeof methods>;

export function initial(c:Choice,period:Period):Draft{
  return {id:c.id,period,days:c.min===7||c.optional?[...weekdays]:c.min===2?["Mon","Thu"]:["Sun"],
    instruction:0,reminder:"",rationale:c.score>0?"preference":"purpose"};
}
export function frequency(c:Choice,days:Day[]){
  return c.optional?"Only as needed":days.length===7?"Daily":days.length+" day(s) each week";
}
export function expand(c:Choice,d:Draft,position:number):Step{
  return {...d,position,category:c.category,instructions:c.directions[d.instruction],
    warnings:c.warnings,frequency:frequency(c,d.days),reason:d.rationale==="preference"?c.reason:c.alternative};
}

export function validatePlan(choices:Choice[],input:unknown):Step[]{
  const parsed=plan.safeParse(input);
  if(!parsed.success)throw Error("Check the schedule, instruction and reminder fields.");
  const out:Step[]=[];
  for(const d of parsed.data){
    const c=choices.find(x=>x.id===d.id);
    if(!c||c.blocked||!c.periods.includes(d.period)||!c.directions[d.instruction])
      throw Error("An item is unavailable or no longer eligible. Reload and check your shelf and profile.");
    if(new Set(d.days).size!==d.days.length||d.days.length<c.min||d.days.length>c.max)
      throw Error("Check the allowed days for "+c.item.name+".");
    if(out.some(o=>o.period===d.period&&choices.find(x=>x.id===o.id)?.purpose===c.purpose))
      throw Error("Choose only one "+c.purpose+" per period.");
    if(out.some(o=>o.id!==c.id&&choices.find(x=>x.id===o.id)?.purpose===c.purpose))
      throw Error("Choose one product for "+c.purpose+" before saving.");
    out.push(expand(c,d,out.filter(o=>o.period===d.period).length+1));
  }
  const wash=out.find(s=>choices.find(c=>c.id===s.id)?.purpose==="shampoo");
  for(const s of out){
    const c=choices.find(c=>c.id===s.id)!;
    if(c.purpose==="conditioner"&&(!wash||s.position<wash.position||s.days.some(d=>!wash.days.includes(d))))
      throw Error("Place conditioner after shampoo on matching wash days.");
    if(c.category==="skincare"&&out.some(o=>o.period===s.period&&o.category===s.category&&o.position<s.position&&choices.find(x=>x.id===o.id)!.rank>c.rank))
      throw Error("Keep cleansing before serum and moisturiser, with sunscreen last.");
  }
  return out;
}
export function fallback(choices:Choice[]):Draft[]{
  const selected=new Map<string,Choice>();
  for(const c of choices.filter(x=>!x.blocked&&!x.optional).sort((a,b)=>b.score-a.score||a.rank-b.rank||a.item.name.localeCompare(b.item.name))){
    if(!selected.has(c.purpose))selected.set(c.purpose,c);
  }
  const rows=[...selected.values()].sort((a,b)=>a.rank-b.rank);
  const result=periods.flatMap(period=>rows.filter(c=>c.periods.includes(period)).map(c=>initial(c,period)));
  const wash=result.find(d=>choices.find(c=>c.id===d.id)?.purpose==="shampoo");
  const safe=result.filter(d=>{
    if(choices.find(c=>c.id===d.id)?.purpose!=="conditioner")return true;
    if(!wash)return false;
    d.days=[...wash.days];return true;
  });
  validatePlan(choices,safe);
  return safe;
}
export function omitted(c:Choice,choices:Choice[],drafts:Draft[]){
  if(c.blocked)return c.blocked;
  if(drafts.some(d=>choices.find(x=>x.id===d.id)?.purpose===c.purpose))return "Another product covers this purpose.";
  if(c.optional)return "Optional. Add only if needed and after checking the package.";
  if(c.purpose==="conditioner")return "Requires a scheduled wash day.";
  return "Available to add from your shelf.";
}
