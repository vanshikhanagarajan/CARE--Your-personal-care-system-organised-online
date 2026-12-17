import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
import { writer } from "../src/server/catalogue/write.ts";

// Explicit integration test. Creates one temporary user without sending email.
const admin = writer().auth.admin;
const email = "care-test-"+crypto.randomUUID()+"@example.com";
const password = crypto.randomUUID()+"aA1!";
const origin = "http://localhost:3000";
const browser = await chromium.launch({channel:"chrome"});
let created;
try {
  const result = await admin.createUser({ email, password, email_confirm:true });
  if(result.error) throw new Error("Temporary user creation failed: "+result.error.code);
  created = result.data.user.id;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const auth = await db.auth.signInWithPassword({email,password});
  assert.equal(auth.data.user?.id,created);
  const denied = await db.rpc("care_ingest",{kind:"product",records:[]});
  assert.equal(denied.error?.code,"42501");
  const profiles = await db.from("user_profiles").select("user_id").limit(1);
  assert.equal(profiles.data?.length,0);
  console.log("Ordinary authenticated ingestion denied and no other profiles visible");
  const page = await browser.newPage({baseURL:origin});
  await page.goto("/login");
  await page.getByLabel("Email",{exact:true}).fill(email);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Login"}).click();
  await page.waitForURL(origin+"/profile",{timeout:45000});
  await page.getByLabel("Full name").fill("CARE integration test");
  await page.getByRole("button",{name:"Save profile"}).click();
  await page.getByText("Profile saved.",{exact:true}).waitFor();
  await page.reload();
  assert.equal(await page.getByLabel("Full name").inputValue(),"CARE integration test");
  console.log("Live login, temporary profile save and refresh passed");
  async function get(path,expected=200) {
    const res = await page.request.get(origin+"/api/catalogue/"+path);
    const body = await res.json();
    if (res.status()!==expected) throw new Error("HTTP "+res.status()+" "+(body.error??"unexpected response"));
    return body.data;
  }
  const found = await get("search?q=creme&brand=NIVEA");
  assert.equal(found.source,"catalogue");
  const item = await get("barcode/42164104");
  assert(found.items.some(p=>p.id===item.id));
  assert.equal((await get("products/"+item.id)).barcode,item.barcode);
  const labels = await get("products/"+item.id+"/ingredients");
  assert(labels.items.every((r,i)=>r.position===i+1));
  const ingredient = await get("ingredients?name=GLYCERIN");
  assert.equal(ingredient.item.pubchem_cid??ingredient.compound.cid,753);
  assert(labels.items.some(r=>r.ingredient_id===ingredient.item.id));
  await get("barcode/9999999999994",404);
  await get("barcode/abc",400);
  await get("search",400);
  console.log("Five authenticated endpoints and 400/404 cases passed");
  await page.getByRole("button",{name:"Logout"}).click();
  await page.waitForURL(origin+"/login");
  await get("barcode/42164104",401);
  console.log("Logout and API 401 passed");
} finally {
  if(created) {
    const {error} = await admin.deleteUser(created);
    if(error) throw new Error("Temporary account cleanup failed");
    console.log("Temporary account removed");
  }
  await browser.close();
}
