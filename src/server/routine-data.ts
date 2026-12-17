import "server-only";
import {createHash} from "node:crypto";
import {requireAccount} from "./session";
import {assess,type Profile} from "@/lib/eligibility";
import {groups,validatePlan,draft,type Draft,type Group,type Method} from "@/lib/routine";
import type {Item} from "@/lib/shelf";

type Entry=Item&{
 seed_position:number|null;ingredient_text:string|null;materials:string|null;manufacturer_instructions:string|null;
 evidence:{ingredients?:string;listing?:string;status?:string};
 product_ingredients:{label_text:string;ingredients:{inci_name:string;ingredient_aliases:{alias:string}[]}|null}[];
};
type Row={id:string;custom_name:string;custom_ingredients:string;category_slug:string;products:Entry|null};

export async function routineData(){
 const {user,client}=await requireAccount();
 const [profile,rows,cats]=await Promise.all([
  client.from("user_profiles").select("preferences,updated_at,user_exclusions(label)").eq("user_id",user.id).maybeSingle(),
  client.from("user_products").select("id,custom_name,custom_ingredients,category_slug,products(id,name,brand,category_slug,image_url,size_text,barcode,seed_position,ingredient_text,manufacturer_instructions,materials,evidence,product_ingredients(label_text,ingredients(inci_name,ingredient_aliases(alias))))").eq("user_id",user.id).order("created_at"),
  client.from("categories").select("slug,parent_slug")
 ]);
 if(profile.error||rows.error||cats.error)throw Error("Unable to load shelf or profile.");
 const prefs:Profile={preferences:Object.fromEntries(Object.entries(profile.data?.preferences??{}).filter(([,v])=>typeof v==="string")) as Record<string,string>,
  exclusions:(profile.data?.user_exclusions??[]).map((r:{label:string})=>r.label)};
 const preferences=profile.data?.preferences??{};
 const checks:Record<string,string>=preferences.packageChecks??{};
 const signatures=new Map<string,string>();
 const choices=(rows.data as unknown as Row[]).map(r=>{
   const p=r.products;
   const slug=p?.category_slug??r.category_slug;
   const top=cats.data.find(x=>x.slug===slug)?.parent_slug??slug;
   const category=(Object.hasOwn(groups,top)?top:"personal-hygiene") as Group;
   const item:Item={id:p?.id??r.id,name:p?.name??r.custom_name,brand:p?.brand??null,barcode:p?.barcode??null,
     category_slug:slug,image_url:p?.image_url??null,size_text:p?.size_text??null,evidence:p?.evidence};
   const labels=p?.product_ingredients??[];
   const signature=createHash("sha256").update(JSON.stringify([user.id,r.id,item.id,item.name,slug,p?.ingredient_text??r.custom_ingredients,p?.materials,p?.manufacturer_instructions,p?.evidence,prefs.preferences,[...prefs.exclusions].sort()])).digest("hex");
   signatures.set(r.id,signature);
   const choice=assess({id:r.id,item,category,slot:p?.seed_position??null,label:p?.ingredient_text??r.custom_ingredients,
     instructions:p?.manufacturer_instructions??null,materials:p?.materials??null,source:p?.evidence?.listing??null,
     unresolved:!labels.length||labels.some(x=>!x.ingredients),
     aliases:labels.flatMap(x=>x.ingredients?[x.ingredients.inci_name,...x.ingredients.ingredient_aliases.map(a=>a.alias)]:[]),
     review:p?.evidence?.ingredients??"missing"},prefs,checks[r.id]===signature);
   if(!Object.hasOwn(groups,top))choice.blocked="Choose a valid category on My Shelf before scheduling.";
   if(!profile.data)choice.blocked="Save your profile before generating a plan.";
   return choice;
 });
 for(const c of choices)if(!c.blocked&&c.purpose==="conditioner"&&!choices.some(o=>!o.blocked&&o.purpose==="shampoo"))
   c.blocked="Needs an eligible shampoo to establish wash days.";
 return {choices,client,prefs,user,preferences,checks,signatures,version:profile.data?.updated_at};
}

export async function loadSaved(){
 const {choices,client,user}=await routineData();
 const result=await client.from("routines").select("period,generation_method,updated_at,routine_steps(user_product_id,position,days,instructions,reason,reminder)").eq("user_id",user.id);
 if(result.error)throw Error("Could not read your saved routine.");
 const drafts:Draft[]=[];
 let skipped=0;
 for(const row of result.data){
   for(const step of [...row.routine_steps].sort((a,b)=>a.position-b.position)){
     const c=choices.find(x=>x.id===step.user_product_id);
     const input=draft.safeParse({id:step.user_product_id,period:row.period,days:step.days,
       instruction:c?.directions.indexOf(step.instructions),reminder:step.reminder??"",rationale:c?.reason===step.reason?"preference":"purpose"});
     if(!input.success){skipped++;continue;}
     try{validatePlan(choices,[...drafts,input.data]);drafts.push(input.data);}
     catch{skipped++;}
   }
 }
 return {choices,drafts,skipped,saved:result.data.length>0,method:(result.data[0]?.generation_method??"rules") as Method};
}
