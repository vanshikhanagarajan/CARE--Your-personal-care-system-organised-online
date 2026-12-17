import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { writer } from "../src/server/catalogue/write.ts";
import { createClient } from "@supabase/supabase-js";

const admin=writer().auth.admin, accounts=[];
const browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage({baseURL:"http://localhost:3000"});
page.setDefaultTimeout(45000);
const button=name=>page.getByRole("button",{name,exact:true});
const click=name=>button(name).click();
const wait=name=>button(name).waitFor();
const label=name=>page.getByLabel(name,{exact:true});
const cards=page.locator("article");
const modal=page.locator("dialog");
async function create(){
  const email="care-shelf-"+crypto.randomUUID()+"@example.com",password=crypto.randomUUID()+"xA4!";
  const {data,error}=await admin.createUser({email,password,email_confirm:true});
  if(error) throw new Error("Temporary account unavailable");
  accounts.push(data.user.id);
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const login=await db.auth.signInWithPassword({email,password});
  assert.equal(login.data.user?.id,data.user.id);
  return {db,email,password};
}
async function login(account){
  await page.goto("/login");
  await label("Email").fill(account.email);await label("Password").fill(account.password);
  await click("Login");await page.waitForURL("**/profile");await page.goto("/shelf");
}
async function scan(code){
  // EAN-8 or zero-prefixed EAN-13 (UPC-A) with all-left odd parity.
  await page.evaluate(code=>{
    const digits=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
    const value=code.length===13?code.slice(1):code;
    const bars="101"+[...value.slice(0,value.length/2)].map(d=>digits[d]).join("")+"01010"+
      [...value.slice(value.length/2)].map(d=>digits[d].replace(/[01]/g,x=>x==="1"?"0":"1")).join("")+"101";
    const canvas=document.createElement("canvas");canvas.width=640;canvas.height=480;
    const ctx=canvas.getContext("2d");
    function paint(){
      ctx.fillStyle="white";ctx.fillRect(0,0,640,480);ctx.fillStyle="black";
      [...bars].forEach((bit,i)=>{if(bit==="1")ctx.fillRect(320-bars.length*2+i*4,110,4,260)});
    }
    navigator.mediaDevices.getUserMedia=async()=>{
      const stream=canvas.captureStream(15);window.testStream=stream;
      const timer=setInterval(()=>{paint();if(!stream.active)clearInterval(timer)},60);
      return stream;
    };
  },code);
  let calls=0;page.on("request",r=>{if(r.url().endsWith("/barcode/"+code))calls++});
  await click("Scan barcode");
  await wait("Confirm and add");
  assert.equal(calls,1);
  assert(await page.evaluate(()=>window.testStream?.active===false));
  assert((await modal.innerText()).includes(code));
  if(code.length===13){
    await click("Close");
    const res=await page.request.get("http://localhost:3000/api/catalogue/barcode/"+code.slice(1));
    assert.equal((await res.json()).data.barcode,code);
    console.log("EAN-13 leading zero and UPC-A equivalent lookup passed");
    return;
  }
  assert((await modal.innerText()).includes("GLYCERIN"));
  await click("Confirm and add");await wait("Owned (1)");
  console.log("Synthetic EAN-8, single submission, stream cleanup, ingredient details and confirmation passed");
}
try{
  const a=await create();await login(a);await wait("Owned (0)");
  await click("Catalogue");assert.equal(await cards.count(),30);
  await page.locator(".chips button").filter({hasText:/oral care/i}).click();assert.equal(await cards.count(),6);
  const updated = await cards.filter({hasText:"Listerine"}).count()>0;
  if(updated){
    await page.setViewportSize({width:390,height:844});
    const filter=page.getByRole("combobox",{name:"Category",exact:true});
    for(const slug of ["skincare","haircare","body-care","personal-hygiene","oral-care"]){
      await filter.selectOption(slug);
      assert.equal(await cards.count(),6);
      assert.equal(await cards.locator("strong").count(),6);
    }
    assert.equal(await filter.locator('option[value="personal-hygiene"]').innerText(),"Personal Hygiene");
    await page.setViewportSize({width:1280,height:800});
    console.log("All five approved categories and 30 names passed");
  }
  await page.getByRole("combobox",{name:"Subcategory",exact:true}).selectOption("mouthwash");assert.equal(await cards.count(),updated?1:2);
  await click("Catalogue");await label("Name or brand").fill(updated?"Neutrogena":"NIVEA");assert.equal(await cards.count(),1);
  if(updated) await cards.getByText(/Deep Clean Facial Cleanser/).waitFor();
  await click("Search catalogue");await page.getByText("1 catalogue results").waitFor();
  await click("Owned (0)");
  console.log("Empty account, catalogue, filters and brand search passed");
  await scan("0726684500062");
  await scan("42164104");
  await click("Edit");await label("Personal notes").fill("Persistence check");await click("Save entry");
  await page.getByText("Persistence check",{exact:true}).waitFor();
  const before=await a.db.from("user_products").select("id,user_id,product_id").single();
  assert(before.data);
  const bad=await a.db.from("user_products").insert({product_id:before.data.product_id,user_id:before.data.user_id});
  assert.equal(bad.error?.code,"23505");
  const b=await create();
  assert.deepEqual((await b.db.from("user_products").select("id")).data,[]);
  assert.deepEqual((await b.db.from("user_products").update({notes:"Denied"}).eq("id",before.data.id).select("id")).data,[]);
  await click("Logout");await page.waitForURL("**/login");await login(a);
  await page.getByText("Persistence check",{exact:true}).waitFor();
  console.log("Edit, duplicate constraint, two-user isolation, logout and persistence passed");
  await click("Remove");await click("Confirm removal");await wait("Owned (0)");
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException("Denied","NotAllowedError")}});
  await click("Scan barcode");await page.getByText(/Camera permission denied/).waitFor();await click("Enter manually");
  await label("Barcode").fill("0726684500062");await click("Look up");await wait("Confirm and add");
  assert((await modal.innerText()).includes("0726684500062"));await click("Close");
  await label("Barcode").fill("9999999999994");await click("Look up");await wait("Save entry");
  assert.equal(await label("Manual barcode").inputValue(),"9999999999994");
  await label("Manual barcode").fill("");await label("Product name including brand").fill("NIVEA Creme");
  await click("Save entry");await wait("Owned (1)");
  await click("Edit");await label("Personal notes").fill("Manual edit");await click("Save entry");
  await page.getByText("Manual edit",{exact:true}).waitFor();
  await click("Remove");await click("Confirm removal");await wait("Owned (0)");
  console.log("Denied camera fallback, leading zero, unknown barcode, manual add/edit/remove passed");
  for(const count of [30,0]){
    await click("Load demo shelf");await click("Add all 30");
    await page.getByText("Added "+count+" products.",{exact:false}).waitFor();
    await wait("Owned (30)");
  }
  assert.equal(await cards.count(),30);
  await button("Remove").first().click();await click("Confirm removal");await wait("Owned (29)");
  assert.deepEqual((await b.db.from("user_products").select("id")).data,[]);
  console.log("Demo scoped, idempotent, removable");
}catch(e){
  console.error("Stage",new URL(page.url()).pathname,(await page.locator('[role=alert],[role=status]').allTextContents()).join(" ").slice(0,160));
  throw e;
}finally{
  await browser.close();
  for(const id of accounts)assert.equal((await admin.deleteUser(id)).error,null);
  console.log("Removed temporary accounts");
}
