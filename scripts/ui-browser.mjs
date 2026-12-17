import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import {writer} from "../src/server/catalogue/write.ts";
import {fields} from "../src/lib/profile.ts";
const admin=writer().auth.admin;
const browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage({baseURL:"http://localhost:3000",reducedMotion:"reduce"});
const errors=[];
page.on("pageerror",e=>errors.push(e.name));
const btn=name=>page.getByRole("button",{name,exact:true});
let account;
async function inspect(name){
 await page.evaluate(()=>document.fonts.ready);
 for(const width of [375,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:width<700?844:960});
  await page.evaluate(()=>scrollTo(0,0));
  await page.waitForTimeout(170);
  const excess=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert(excess<=0,name+" overflow at "+width+" by "+excess);
  if(width===390||width===1440)await page.screenshot({path:"docs/ui/"+name+"-"+width+".png",mask:[page.locator("input[readonly]")],maskColor:"#dbe3d0"});
 }
 console.log(name,"passed six widths");
}
try{
 const email="care-ui-"+crypto.randomUUID()+"@example.com",password=crypto.randomUUID()+"aaB12!";
 const created=await admin.createUser({email,password,email_confirm:true});
 account=created.data.user?.id;
 assert(account);
 await page.goto("/");
 await page.waitForSelector(".ready");
 await btn("Show password").click();assert.equal(await page.locator("[name=password]").getAttribute("type"),"text");
 await btn("Hide password").click();
 await inspect("auth");
 await page.getByLabel("Email",{exact:true}).fill(email);
 await page.getByLabel("Password",{exact:true}).fill(password);
 await btn("Login").click();await page.waitForURL("**/profile");
 for(const field of fields)assert.equal(await page.locator('[name="'+field+'"]').count(),1);
 await page.getByLabel("Full name").fill("CARE review");
 await page.getByLabel("Skin goals").fill("Hydration");
 await btn("Save profile").click();
 await page.getByText("Profile saved.").waitFor();
 await page.reload();
 assert.equal(await page.getByLabel("Skin goals").inputValue(),"Hydration");
 await inspect("profile");
 await page.goto("/shelf");
 await btn("Load demo shelf").click();await btn("Add all 30").click();await btn("Owned (30)").waitFor();
 await btn("Catalogue").click();
 await page.locator("article img").first().evaluate(img=>img.decode());
 await inspect("shelf");
 await btn("Details").first().click();
 await page.getByText("Original ingredients").waitFor();
 await inspect("product");
 await btn("Close").click();
 await page.goto("/routine");
 await btn("Generate My Routine").click();
 await page.getByText(/Draft ready/).waitFor();
 await inspect("routine");
 await page.goto("/reset-password");
 const replacement=crypto.randomUUID()+"Aa3!";
 await page.getByLabel("Password",{exact:true}).fill(replacement);
 await btn("Change password").click();
 await page.waitForURL("**/profile");
 await btn("Logout").click();await page.waitForURL("**/login");
 await page.getByLabel("Email",{exact:true}).fill(email);
 await page.getByLabel("Password",{exact:true}).fill(replacement);
 await btn("Login").click();await page.waitForURL("**/profile");
 console.log("Temporary account password change and sign-in passed");
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
 if(account)assert.equal((await admin.deleteUser(account)).error,null);
}
