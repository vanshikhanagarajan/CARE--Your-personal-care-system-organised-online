"use server";
import OpenAI from "openai";
import {zodTextFormat} from "openai/helpers/zod";
import {revalidatePath} from "next/cache";
import {routineData} from "./routine-data";
import {tags} from "@/lib/eligibility";
import {generatePlan,selection} from "@/lib/planner";
import {methods,validatePlan,type Draft,type Method} from "@/lib/routine";

export async function checkPackage(id:string,confirm:boolean){
 const {choices,client,user,preferences,checks,signatures,version}=await routineData();
 const c=choices.find(x=>x.id===id);
 if(typeof confirm!=="boolean"||!c||!(confirm?c.reviewable:c.confirmed))throw Error("Refresh your shelf.");
 const packageChecks={...checks};
 if(confirm)packageChecks[id]=signatures.get(id)!;
 else delete packageChecks[id];
 const {error,data}=await client.from("user_profiles").update({preferences:{...preferences,packageChecks}})
   .eq("user_id",user.id).eq("updated_at",version).select("user_id").single();
 if(error||!data)throw Error("Profile changed. Reload and retry.");
 revalidatePath("/routine");
 return (await routineData()).choices;
}

export async function generateRoutine(){
 const {choices,prefs}=await routineData();
 const eligible=choices.filter(c=>!c.blocked&&!c.optional);
 const key=process.env.OPENAI_API_KEY?.trim();
 const result=await generatePlan(choices,key?async()=>{
   const client=new OpenAI({apiKey:key,timeout:14000,maxRetries:0});
   const options=eligible.map(c=>({id:c.id,category:c.category,role:c.purpose,periods:c.periods,
     preferenceTags:tags(prefs,c.category),purpose:c.alternative,preference:c.score?c.reason:null,
     directions:c.directions[0],warnings:c.warnings}));
   const response=await client.responses.parse({
    model:process.env.OPENAI_MODEL?.trim()||"gpt-4.1-mini",store:false,
    instructions:"Choose one eligible item per distinct role using the supplied preference tags. Use preference as the explanation only when supplied and relevant, otherwise use purpose. Omit conditioner if no shampoo. Prefer relevant profile matches. Use only supplied IDs. Never prescribe or create directions.",
    input:JSON.stringify(options),text:{format:zodTextFormat(selection,"routine_selection")}
   });
   return response.output_parsed;
 }:undefined);
 return {...result,choices};
}

export async function saveRoutine(drafts:Draft[],method:Method){
 const {choices,client}=await routineData();
 const parsed=methods.safeParse(method);
 if(!parsed.success)return {error:"Invalid generation method."};
 let steps;
 try{steps=validatePlan(choices,drafts);}
 catch(e){return {error:e instanceof Error?e.message:"Please check the steps."};}
 const {error}=await client.rpc("care_save_plan",{steps,method:parsed.data});
 if(error)return {error:"Could not save. Check your shelf and try again."};
 revalidatePath("/routine");
 return {error:""};
}
