import type { Choice,Group,Period } from "./routine";
import type { Item } from "./shelf";
export type Profile={preferences:Record<string,string>; exclusions:string[]};
export type ProductInput={
  id:string;item:Item;category:Group;slot:number|null;label:string|null;aliases:string[];
  instructions:string|null;source:string|null;unresolved:boolean;review:string;materials:string|null;
};
const daily:Period[]=["morning","evening"];
const oral="https://www.mouthhealthy.org/oral-health-recommendations";
const hygiene="https://www.cdc.gov/hygiene/about/menstrual-hygiene.html";
const normal=(v:string)=>v.normalize("NFKD").toLowerCase().replace(/[^a-z0-9\p{L}]+/gu," ").trim();
const synonyms=[["perfume","fragrance","parfum"],["glycerin","glycerol"],["water","aqua"],["vitamin c","ascorbic acid"],["salicylic acid","bha"],["niacinamide","nicotinamide"]];
const fields:Record<Group,string[]>={
 skincare:["skinType","skinGoals","skinConcerns","skinSensitivity"],
 haircare:["hairType","hairGoals","scalp","hairConcerns","treatments"],
 "body-care":["bodyType","bodyGoals","bodyConcerns","bodySensitivity"],
 "oral-care":["oralGoals","oralConcerns"],"personal-hygiene":["hygiene","products","materials"]
};
// Use only predefined preference terms, never raw profile text in a model prompt.
const signals=["dry","oily","combination","sensitive","hydration","moisture","bright","tone","spots","oil control","sun","uv","blonde","blond","grey","gray","brass","colour","damaged","curls","frizz","plaque","cavity","floss","fresh","soft","pads","period","fragrance free","simple","minimal"];
export function tags(p:Profile,category:Group){
 const text=normal([...fields[category],"other","fragrance"].map(k=>p.preferences[k]||"").join(" "));
 return signals.filter(s=>text.includes(s));
}

export function assess(x:ProductInput,p:Profile,confirmed=false):Choice{
 const {item,category,id}=x;
 const prefs=tags(p,category);
 const sensitive=/sensitiv|irritat|reactive/.test(prefs.join(" "))||
   !!(category==="skincare"?p.preferences.skinSensitivity:category==="body-care"?p.preferences.bodySensitivity:"")?.trim().match(/^(?!none$|no$|n\/a$).+/i);
 const fragrance=/avoid|free|unscent|sensitive|no fragrance|^none$/i.test(p.preferences.fragrance?.trim()??"");
 const list=normal([item.brand,item.name,x.label,x.materials,...x.aliases].filter(Boolean).join(" "));
 const exclusions=p.exclusions.flatMap(term=>term.split(/[,;\n]/)).map(normal)
   .filter(t=>t&&!/^(none|no|n a|na|nil|nothing|no known allergies|none known|no allergies|no exclusions|none reported)$/.test(t));
 const excluded=[...exclusions,...(fragrance?["fragrance"]:[])];
 const hit=excluded.some(t=>(synonyms.find(g=>g.includes(t))??[t]).some(a=>list.includes(a)));
 const base:Choice={id,item,category,purpose:"unconfirmed use",periods:[],rank:99,directions:[],min:7,max:7,optional:false,
   reason:"",alternative:"",warnings:[],blocked:"",source:x.source,score:0};
 const block=(blocked:string)=>({...base,blocked});
 if(hit)return block("Matches a stated allergy, ingredient exclusion or fragrance preference.");
 const slug=item.category_slug;
 const accessory=slug==="toothbrush"||slug==="floss"||x.slot===25;
 if(x.review==="conflicting")return block("Conflicting formula evidence. Check the exact pack before scheduling.");
 if(sensitive&&[2,4,5,14,16,17].includes(x.slot??0))return block("Review your stated sensitivities and the product label before use.");
 const uncertainty=accessory
   ? exclusions.length&&!x.materials?"Materials are unknown. Check exclusions against the package.":""
   : (!x.label?.trim()||x.unresolved)&&(exclusions.length||fragrance||sensitive)
     ?"Unresolved label entries require review against your preferences."
     : (exclusions.length||fragrance)&&x.review!=="brand-reported list"?"Check the full regional label against your exclusions and fragrance preferences.":"";
 const warnings=["Confirm the exact package and its directions before use."];
 if(accessory)warnings.push("Materials and variant are unconfirmed. Check fit and packaging.");
 else if(!x.label||x.unresolved||x.review!=="brand-reported list")warnings.push("Ingredient identification is incomplete. This does not establish suitability.");
 if(sensitive)warnings.push("Review the label against your sensitivities.");
 function allow(purpose:string,periods:Period[],rank:number,benefit:string,match:string[],min=7,max=7,direction=x.instructions!,source=x.source,optional=false):Choice{
    if(uncertainty&&!confirmed)return {...block(uncertainty),reviewable:true};
    if(uncertainty){base.confirmed=true;warnings.push("You confirmed the package check. Recheck any replacement or reformulated pack.");}
    const signal=prefs.find(v=>match.includes(v));
    return {...base,purpose,periods,rank,alternative:benefit,reason:signal?benefit+" Matches your “"+signal+"” preference.":benefit,
      score:signal?1:0,directions:[direction,"Review the current pack first. "+direction],min,max,warnings,source,optional};
 }
 if(!x.slot){
   if(x.instructions)return block("Check the product-specific instructions before setting a schedule.");
   warnings.push("General guidance only. Check the label for restrictions and frequency.");
   if(slug==="toothbrush"||slug==="floss"){
     return allow(slug,slug==="floss"?["evening"]:daily,slug==="floss"?30:50,
       slug==="floss"?"Daily interdental cleaning.":"Regular brushing.",["plaque"],7,7,
       slug==="floss"?"Clean between teeth following package instructions.":"Brush gently for two minutes following your dental guidance.",oral);
   }
   if(slug==="cleanser"&&!sensitive&&!/acid|peel|scrub|medicated|peroxide|retinol|exfoliat/i.test(list))
     return allow("face cleanser",["evening"],10,"An evening face wash.",["oily"],7,7,
       "For a gentle daily face wash, follow the label, rinse and pat dry.","https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101");
   if(slug==="hand-wash")return allow("hand washing",["weekly"],10,"Optional handwashing reminder.",[],1,7,
     "When needed, lather and scrub hands for at least 20 seconds, rinse and dry.","https://www.cdc.gov/clean-hands/about/index.html",true);
   return block("No reviewed schedule for this product type. Check the exact pack.");
 }
 if(!accessory&&!x.instructions)return block("No confirmed directions for this variant.");
 if(!accessory&&!x.label&&[4,5,14,16,17].includes(x.slot))return block("Check this treatment’s ingredient list before scheduling.");
 switch(x.slot){
   case 1:return allow("face moisturiser",daily,30,"Provides a moisturising step after cleansing.",["dry","hydration","moisture"]);
   case 2:warnings.push("Avoid the eye area. Reduce use if irritation occurs.");return allow("face cleanser",daily,10,"Cleanses before leave-on products.",["oily","combination"]);
   case 4:case 5:
     if(prefs.includes("minimal")||prefs.includes("simple"))return block("Left out to keep your routine simple.");
     warnings.push("Introductory schedule only. Check the label and patch-test guidance before changing use.");
     return allow("face serum",["morning"],20,x.slot===4?"One vitamin C serum before moisturiser.":"One niacinamide serum before moisturiser.",x.slot===4?["bright","spots"]:["oily","oil control","tone"]);
   case 6:warnings.push("This is the initial application. Follow the label for reapplication.");return allow("face sunscreen",["morning"],40,"Finishes the morning skin routine before sun exposure.",["sun","uv"]);
   case 8:
     if(!prefs.some(v=>["blonde","blond","grey","gray","brass"].includes(v)))return block("Purple shampoo is intended for specific hair colours. Confirm your hair profile.");
     warnings.push("Check colour suitability. Avoid eye contact.");
     return allow("shampoo",["weekly"],10,"Weekly toning wash for the hair colour in your profile.",["blonde","blond","grey","gray","brass"],1,1);
   case 9:return allow("conditioner",["weekly"],20,"Follows the chosen shampoo on wash days.",["dry","frizz","damaged"],1,3);
   case 11:return allow("shampoo",["weekly"],10,"A wash schedule with adjustable days.",["dry","hydration","moisture"],2,3);
   case 15:return allow("body wash",["evening"],10,"A single daily rinse-off step, without layering washes.",["dry","hydration","moisture"]);
   case 16:warnings.push("Patch test as directed. Confirm the label's duration before continuing.");return allow("body wash",["evening"],10,"A single daily rinse-off step for the body.",["oily"]);
   case 17:warnings.push("Check the patch-test instructions before starting.");return allow("body lotion",daily,20,"Adds a body moisturising step.",["dry","moisture","hydration"]);
   case 20:return allow("toothpaste",daily,40,"Provides toothpaste for regular brushing.",["cavity","fresh"]);
   case 23:return allow("toothbrush",daily,50,"Supports regular tooth brushing.",["plaque","soft"],7,7,"Brush gently for two minutes according to your dental guidance.",oral);
   case 24:return allow("floss",["evening"],30,"A daily interdental cleaning step.",["floss","plaque"],7,7,"Clean gently between teeth following the floss package directions.",oral);
   case 25:return allow("menstrual pads",["weekly"],70,"Optional reminder for days when pads are needed.",["pads","period"],1,7,"Use only during your period as needed. Follow the pack and change regularly, not just at reminder time.",hygiene,true);
   default:return block("No reliable schedule for this exact variant. Check the label or seek professional guidance where appropriate.");
 }
}
