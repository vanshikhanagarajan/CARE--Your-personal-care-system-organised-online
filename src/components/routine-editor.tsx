"use client";

import {Sun,Moon,CalendarDays} from "lucide-react";
import { useState,useTransition } from "react";
import { Picture } from "./product-info";
import {checkPackage,generateRoutine,saveRoutine} from "@/server/routine-actions";
import {groups,periods,weekdays,initial,omitted,expand,validatePlan,type Choice,type Draft,type Method} from "@/lib/routine";

type State={choices:Choice[];drafts:Draft[];saved:boolean;skipped:number;method:Method};
export function RoutineEditor({state}:{state:State}){
 const [choices,setChoices]=useState(state.choices);
 const [steps,setSteps]=useState(state.drafts);
 const [method,setMethod]=useState(state.method);
 const [dirty,mark]=useState(false);
 const [filter,select]=useState("");
 const [message,say]=useState(state.skipped?"Some saved steps need review after changes to your profile or shelf.":state.saved?"Saved routine loaded.":"Generate a plan or add individual eligible products.");
 const [problem,fail]=useState("");
 const [busy,start]=useTransition();
 const visible=(c:Choice)=>!filter||c.category===filter;
 const find=(d:Draft)=>choices.find(c=>c.id===d.id)!;
 function edit(next:Draft[]){
   setSteps(next);setMethod("edited");mark(true);say("Unsaved changes.");fail("");
 }
 function replace(i:number,changes:Partial<Draft>){
   edit(steps.map((d,j)=>j===i?{...d,...changes}:d));
 }
 function move(i:number,j:number){
   const next=steps.slice();[next[i],next[j]]=[next[j],next[i]];edit(next);
 }
 function review(c:Choice){
   if(!c.confirmed&&!window.confirm("I checked the exact "+c.item.name+" package, including ingredients or materials, against my allergies, exclusions and preferences. I found no conflict. If unsure, cancel."))return;
   start(async()=>{
     try{
       const next=await checkPackage(c.id,!c.confirmed);
       setChoices(next);select("");fail("");
       const remaining=steps.filter(d=>next.some(x=>x.id===d.id&&!x.blocked));
       if(remaining.length!==steps.length)edit(remaining);
       say(c.confirmed?"Check removed. Review your remaining steps.":"Package check saved. Generate a routine or add the product below.");
     }catch{fail("Could not save the package check. Refresh and try again.");}
   });
 }
 function generate(){
   if(dirty&&!window.confirm("Replace the unsaved draft?"))return;
   fail("");say("Checking your shelf…");
   start(async()=>{
     try{
       const result=await generateRoutine();
       setChoices(result.choices);setSteps(result.drafts);setMethod(result.method);mark(true);select("");
       say(result.drafts.length?"Draft ready. Review the steps and save to keep them.":result.choices.some(c=>!c.blocked)?"Only optional reminders are available. Add them below as needed.":"No eligible products. Check the reasons below.");
     }catch{fail("Could not refresh your shelf. Your current plan is unchanged.");say("");}
   });
 }
 function save(){
   fail("");
   try{validatePlan(choices,steps);}catch(e){fail(e instanceof Error?e.message:"Check the schedule.");return;}
   if(!steps.length&&state.saved&&!window.confirm("Save an empty plan and clear previous steps?"))return;
   start(async()=>{
     try{
       const result=await saveRoutine(steps,method);
       if(result.error){fail(result.error);return;}
       mark(false);say("Routine saved.");
     }catch{fail("Unable to save. Your changes are still here.");}
   });
 }
 function image(c:Choice){return <div className="w-28 shrink-0"><Picture item={c.item}/></div>;}
 const eligible=choices.filter(c=>!c.blocked);
 const addable=eligible.filter(c=>visible(c)&&c.periods.some(period=>!steps.some(s=>s.id===c.id&&s.period===period)));
 return <section className="shelf routine">
   <h1>My Routine</h1>
   <p>{choices.length} shelf products · {eligible.length} eligible · {choices.length-eligible.length} excluded · {steps.length} steps across all categories</p>
   {!!choices.length&&!eligible.length&&<p role="alert">No products can be scheduled yet. <a href="/profile">Check My Profile</a> for inaccurate exclusions. Keep real allergies listed.</p>}
   {!choices.length&&<p>Your shelf is empty. <a href="/shelf">View My Shelf</a></p>}
   <fieldset disabled={busy}>
     <div className="flex flex-wrap gap-2">
       <button className="primary" disabled={!eligible.length} onClick={generate}>{steps.length||state.saved?"Regenerate My Routine":"Generate My Routine"}</button>
       <button onClick={save} disabled={!dirty}>Save routine</button>
       <button onClick={()=>{if(!dirty||window.confirm("Discard changes and reload?"))location.reload()}}>Reload saved</button>
     </div>
     <p role="status" aria-live="polite">{busy?"Working…":message}</p>
     {problem&&<p role="alert">{problem}</p>}
     <label>Filter category<select value={filter} onChange={e=>select(e.target.value)}>
       <option value="">All categories</option>
       {Object.entries(groups).map(([id,name])=><option key={id} value={id}>{name}</option>)}
     </select></label>
     {filter&&<button onClick={()=>select("")}>Show all categories</button>}
     <p className="text-sm">Confirm each package before following a step. Weekly days are adjustable reminders. Saving includes all categories.</p>
     {choices.some(c=>c.reviewable||c.confirmed)&&<details open={!eligible.length}>
       <summary>Package checks ({choices.filter(c=>c.reviewable).length} pending)</summary>
       <p>Only confirm products you have checked against your profile. Leave uncertain products out. Saving My Profile clears previous checks.</p>
       {choices.filter(c=>c.reviewable||c.confirmed).map(c=><div key={c.id} className="my-3">
         <strong>{c.item.brand} {c.item.name}</strong> {c.blocked}
         <button onClick={()=>review(c)}>{c.confirmed?"Undo check":"Confirm package check"}</button>
       </div>)}
     </details>}
     {periods.map(period=>{
       const Icon={morning:Sun,evening:Moon,weekly:CalendarDays}[period];
       const rows=steps.map((d,i)=>({d,i})).filter(({d})=>d.period===period);
       const shown=rows.filter(({d})=>visible(find(d)));
       return <section className="period" key={period} aria-label={period}>
         <h2 className="capitalize"><Icon/>{period} routine</h2>
         {!shown.length&&<p>{rows.length?"Steps hidden by your category filter.":!steps.length&&eligible.length?"Generate a draft or add eligible products below.":"No "+period+" steps scheduled."}</p>}
         {shown.map(({d,i},j)=>{
           const c=find(d),s=expand(c,d,rows.findIndex(x=>x.i===i)+1);
           return <article key={c.id} className="my-4 rounded-xl border border-[#bacbc0] bg-white p-4">
             <div className="flex flex-wrap items-center gap-4">
              {image(c)}<div className="min-w-0 flex-1">
               <small>{groups[c.category]} · {s.frequency}</small>
               <h3>{s.position}. {c.item.brand} {c.item.name}</h3>
               {s.reason}
              </div>
             </div>
             <p className="instructions">{s.instructions}</p>
             <ul className="list-disc pl-5 text-sm">{s.warnings.map(w=><li key={w}>{w}</li>)}</ul>
             {c.source&&<a href={c.source} target="_blank" rel="noreferrer">Usage reference</a>}
             <details className="my-3"><summary className="cursor-pointer">Edit instructions and schedule</summary>
              <label>Usage instructions<select value={d.instruction} onChange={e=>replace(i,{instruction:Number(e.target.value)})}>
               {c.directions.map((text,n)=><option key={text} value={n}>{text}</option>)}
              </select></label>
              <label>Personal reminder<input maxLength={160} value={d.reminder} onChange={e=>replace(i,{reminder:e.target.value})}/></label>
              {c.periods.length>1&&<label>Period<select value={period} onChange={e=>replace(i,{period:e.target.value as Draft["period"]})}>
                {c.periods.map(p=><option disabled={p!==period&&steps.some(x=>x.id===c.id&&x.period===p)} key={p}>{p}</option>)}
              </select></label>}
              {c.min===7?<p>Daily schedule. Remove this step to skip this period.</p>:<>
               <p>{c.optional?"Optional reminders":c.min===c.max?"Choose one day":"Choose "+c.min+"–"+c.max+" days per week"} · {s.frequency}</p>
               <div className="flex flex-wrap gap-1">{weekdays.map(day=><button key={day} aria-pressed={d.days.includes(day)}
                 onClick={()=>replace(i,{days:d.days.includes(day)?d.days.filter(x=>x!==day):[...d.days,day]})}>{day}</button>)}</div>
              </>}
             </details>
             {d.reminder&&<p>Your reminder — {d.reminder}</p>}
             {period==="weekly"&&<p>{weekdays.filter(day=>d.days.includes(day)).join(" · ")}</p>}
             <div className="flex flex-wrap gap-2">
               <button disabled={!j} onClick={()=>move(i,shown[j-1].i)}>Move up</button>
               <button disabled={j===shown.length-1} onClick={()=>move(i,shown[j+1].i)}>Move down</button>
               <button onClick={()=>edit(steps.filter((_,n)=>n!==i))}>Remove step</button>
             </div>
           </article>;
         })}
       </section>;
     })}
     <h2>Add from My Shelf</h2>
     {addable.length===0&&<p>{filter?"No additional steps in this category. Show all categories to see other options.":eligible.length?"All available steps are scheduled.":"Check the excluded products below."}</p>}
     {addable.map(c=><div key={c.id} className="my-3"><strong>{c.item.brand} {c.item.name}</strong>
       <div className="flex flex-wrap gap-2">{c.periods.filter(period=>!steps.some(d=>d.period===period&&d.id===c.id)).map(period=>
         <button key={period} onClick={()=>{
           const entry=initial(c,period);
           if(c.purpose==="conditioner"){
             const wash=steps.find(d=>find(d).purpose==="shampoo");
             if(!wash){fail("Add shampoo first to choose wash days.");return;}
             entry.days=[...wash.days];
           }
           const before=steps.findIndex(d=>d.period===period&&find(d).category===c.category&&find(d).rank>c.rank);
           const next=steps.slice();
           next.splice(before<0?steps.length:before,0,entry);
           if(steps.some(d=>d.id!==c.id&&find(d).purpose===c.purpose)){fail("Remove the existing "+c.purpose+" before switching products.");return;}
           edit(next);
         }}>Add to {period}</button>)}</div></div>)}
     <h2>Unscheduled products</h2>
     {eligible.filter(c=>visible(c)&&!steps.some(d=>d.id===c.id)).map(c=>
      <p key={c.id}><strong>{c.item.brand} {c.item.name}</strong> — {omitted(c,choices,steps)}</p>)}
     <h2>Excluded products across all categories</h2>
     {choices.filter(c=>c.blocked).map(c=><p key={c.id} data-exclusion={c.blocked}><strong>{c.item.brand} {c.item.name}</strong> — {c.blocked}</p>)}
     {dirty&&<button className="primary" onClick={save}>Save all changes</button>}
     {problem&&<p>{problem}</p>}
   </fieldset>
   <p className="text-sm"><a href="https://world.openbeautyfacts.org/data">Open Beauty Facts contributors</a> · Photos CC BY-SA 3.0. Regional packaging can vary.</p>
 </section>;
}
