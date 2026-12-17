import {z} from "zod";
import {fallback,validatePlan,type Choice,type Draft,type Method} from "./routine.ts";

export const selection=z.object({picks:z.array(z.object({
  id:z.string(),explanation:z.enum(["purpose","preference"])
}).strict())}).strict();

export function buildProposal(options:Choice[],raw:unknown):Draft[]{
  const {picks}=selection.parse(raw);
  const required=new Set(fallback(options).map(d=>options.find(c=>c.id===d.id)!.purpose));
  const candidates=picks.map(pick=>{
    const c=options.find(x=>x.id===pick.id);
    if(!c||c.blocked||c.optional||!required.delete(c.purpose))throw Error("Invalid selection");
    if(pick.explanation==="preference"&&!c.score)throw Error("Unsupported reason");
    return c;
  });
  if(required.size)throw Error("Incomplete response");
  const result=fallback(candidates).map(d=>({...d,rationale:picks.find(p=>p.id===d.id)!.explanation}));
  validatePlan(options,result);
  return result;
}

export async function generatePlan(options:Choice[],ask?:()=>Promise<unknown>):Promise<{drafts:Draft[];method:Method}>{
  const drafts=fallback(options);
  if(ask&&drafts.length){
    try{return {drafts:buildProposal(options,await ask()),method:"assisted"};}
    catch { /* Discard invalid or unavailable suggestions as a unit. */ }
  }
  return {drafts,method:"rules"};
}
