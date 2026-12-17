import {chromium} from "playwright-core";
import {createClient} from "@supabase/supabase-js";
import {writer} from "../src/server/catalogue/write.ts";
import assert from "node:assert/strict";

const admin=writer().auth.admin,ids=[];
const browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage({baseURL:"http://localhost:3000",viewport:{width:390,height:800}});
page.setDefaultTimeout(50000);
page.on("pageerror",e=>console.log("Browser exception",e.name));
page.on("response",r=>{if(r.request().method()==="POST"&&new URL(r.url()).pathname==="/routine")console.log("Routine POST",r.status());});
const btn=name=>page.getByRole("button",{name,exact:true});
async function create(){
 const details={email:"care-test-"+crypto.randomUUID()+"@example.com",password:crypto.randomUUID()+"aB1!"};
 const {data,error}=await admin.createUser({...details,email_confirm:true});
 if(error)throw Error(error.code);
 ids.push(data.user.id);
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
   {auth:{persistSession:false,autoRefreshToken:false}});
 assert.equal((await db.auth.signInWithPassword(details)).data.user.id,data.user.id);
 return {db,details,id:data.user.id};
}
async function login(a){
 await page.goto("/login");await page.getByLabel("Email",{exact:true}).fill(a.details.email);
 await page.getByLabel("Password",{exact:true}).fill(a.details.password);
 await btn("Login").click();await page.waitForURL("**/profile");
 await page.goto("/routine");
}
const ok=async q=>{const {error,data}=await q;if(error)throw Error(error.code+" "+error.message);return data;};
try{
 const a=await create(),b=await create();
 const profile=avoid=>a.db.rpc("save_profile",{p_name:"CARE routine test",p_preferences:{skinGoals:"hydration",skinType:"dry",hairType:"dry",oralGoals:"floss"},p_allergies:[],p_avoid:avoid});
 await ok(profile(["None","N/A"]));await login(a);
 await page.getByText(/Your shelf is empty/).waitFor();
 const products=await ok(a.db.from("products").select("id,seed_position,image_url,barcode,product_source_records(id)").not("seed_position","is",null));
 assert.equal(products.length,30);assert(products.every(p=>p.product_source_records.length>0));
 await ok(a.db.from("user_products").insert(products.map(p=>({user_id:a.id,product_id:p.id}))));
 async function checkImages(selector,expected){
   const imgs=page.locator(selector);
   await imgs.first().waitFor();
   if(expected!==undefined)assert.equal(await imgs.count(),expected);
   await imgs.evaluateAll(async nodes=>{
     await Promise.all(nodes.map(async img=>{
       img.loading="eager";await img.decode();
       if(!img.naturalWidth||getComputedStyle(img).objectFit!=="contain")throw Error("Image failed");
     }));
   });
 }
 const total=products.filter(p=>p.image_url).length;
 await page.goto("/shelf");await btn("Owned (30)").waitFor();
 await checkImages("article img",total);
 await btn("Catalogue").click();await checkImages("article img",total);
 await page.getByLabel("Name or brand",{exact:true}).fill("Plum");
 await btn("Search catalogue").click();await page.getByText(/catalogue results/).waitFor();
 await checkImages("article img");
 await page.locator("article").filter({hasText:"10% Niacinamide"}).getByText("Details",{exact:true}).click();
 await checkImages("dialog img",1);await btn("Close").click();
 await page.getByLabel("Barcode",{exact:true}).fill("8904430201070");
 await btn("Look up").click();await checkImages("dialog img",1);await btn("Close").click();
 console.log("Decoded all",total,"images in owned and catalogue, plus search, details and barcode");
 await page.goto("/routine");
 await btn("Generate My Routine").click();
 await page.getByText(/Draft ready/).waitFor();
 console.log(await page.getByText(/shelf products ·/).innerText());
 console.log(await page.locator("[data-exclusion]").allTextContents());
 for(const period of ["morning","evening","weekly"]){
   const n=await page.locator("section[aria-label="+period+"] article").count();
   console.log(period,n);assert(n>0);
 }
 await page.getByLabel("Filter category").selectOption("personal-hygiene");
 await btn("Show all categories").click();
 const morning=page.locator('section[aria-label="morning"] article');
 const weekly=page.locator('section[aria-label="weekly"] article');
 assert((await morning.count())>2);assert((await weekly.count())>=1);
 await checkImages("article img");
 await morning.first().locator("summary").click();
 await morning.first().locator("select").first().selectOption("1");
 await morning.first().locator("input").fill("Remember label");
 await weekly.first().locator("summary").click();
 await weekly.first().getByRole("button",{name:"Sat",exact:true}).click();
 await morning.last().getByRole("button",{name:"Move up"}).click();
 await btn("Save routine").click();
 await page.getByText("Routine saved.",{exact:true}).waitFor();
 const plans=await ok(a.db.from("routines").select("id,period,generation_method,routine_steps(*)"));
 assert.equal(plans.length,3);
 const all=plans.flatMap(r=>r.routine_steps);
 assert(all.some(s=>s.reminder==="Remember label"&&s.instructions.startsWith("Review the current pack")));
 assert(all.some(s=>s.days.includes("Sat")&&s.frequency.startsWith("3 ")));
 console.log("Saved and edited steps",all.length);
 assert.deepEqual(await ok(b.db.from("routines").select("id")),[]);
 assert.deepEqual(await ok(b.db.from("routine_steps").select("position")),[]);
 assert.deepEqual(await ok(b.db.from("routines").update({name:"unauthorized"}).eq("id",plans[0].id).select("id")),[]);
 const bad=await b.db.rpc("care_save_plan",{steps:[{...all[0],id:all[0].user_product_id,period:"morning"}],method:"edited"});
 assert.equal(bad.error?.code,"23503");
 assert.deepEqual(await ok(b.db.from("routines").select("id")),[]);
 console.log("Cross-account RLS and rollback passed");
 await btn("Logout").click();await page.waitForURL("**/login");await login(a);
 await page.getByText(/Your reminder/).waitFor();
 const removed=all.find(s=>s.reminder==="Remember label");
 await ok(a.db.from("user_products").delete().eq("id",removed.user_product_id));
 await page.reload();await page.getByText(/Saved routine loaded|Some saved steps/).waitFor();
 assert.equal(await page.getByText(/Your reminder/).count(),0);
 assert.equal((await ok(a.db.from("routine_steps").select("position").eq("user_product_id",removed.user_product_id))).length,0);
 await ok(profile(["Glycerin"]));await page.reload();await page.getByText(/Some saved steps/).waitFor();
 assert.equal(await page.locator("article").filter({hasText:"Super Light Gel"}).count(),0);
 await ok(profile([]));await page.reload();
 await btn("Regenerate My Routine").click();await page.getByText(/Draft ready/).waitFor();
 await btn("Save routine").click();await page.getByText("Routine saved.",{exact:true}).waitFor();
 console.log("Generated method", (await ok(a.db.from("routines").select("generation_method")))[0].generation_method);
 const count=await page.locator("article").count();
 await page.getByRole("button",{name:"Remove step"}).first().click();
 assert.equal(await page.locator("article").count(),count-1);
 await btn("Add to weekly").last().click();
 assert.equal(await page.locator("article").count(),count);
 const owned=await ok(a.db.from("user_products").select("product_id"));
 const missing=products.filter(p=>!owned.some(r=>r.product_id===p.id));
 assert.equal(missing.length,1);
 await ok(a.db.from("user_products").insert({user_id:a.id,product_id:missing[0].id}));
 await ok(profile(["Latex","Niacinamide"]));await page.reload();
 console.log("Restricted",await page.getByText(/shelf products ·/).innerText());
 assert.equal(await page.locator("[data-exclusion]").count(),30);
 page.on("dialog",d=>d.accept());
 for(const name of ["Slim Soft","Hyaluron Moisture Shampoo"]){
   const box=page.locator("details > div").filter({hasText:name}).first();
   await box.locator("xpath=..").evaluate(el=>el.open=true);
   await box.getByText("Confirm package check").click();
   await box.getByText("Undo check").waitFor({state:"attached",timeout:10000});
 }
 await btn("Regenerate My Routine").click();await page.getByText(/Draft ready/).waitFor();
 console.log("Reviewed",await page.getByText(/shelf products ·/).innerText());
 await btn("Save routine").click();await page.getByText("Routine saved.",{exact:true}).waitFor();
 await page.reload();assert.equal(await page.locator("article").count(),3);
 await ok(profile(["Glycerin"]));await page.reload();
 assert.equal(await page.getByText("Undo check").count(),0);
 console.log("Empty, edit, reorder, frequency, login persistence, removal, changed exclusions, regenerate, manual add passed");
}catch(e){
 console.log("Page",new URL(page.url()).pathname,(await page.locator('[role="alert"],[role="status"]').allTextContents()).join(" ").slice(0,180));throw e;
}finally{await browser.close();for(const id of ids)assert.equal((await admin.deleteUser(id)).error,null);console.log("Temporary accounts removed");}
