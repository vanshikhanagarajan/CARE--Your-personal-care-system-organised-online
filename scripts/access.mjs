import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage({baseURL:"http://localhost:3000"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.name));
  for (const path of ["/profile","/shelf","/routine","/reset-password"]) {
    await page.goto(path);
    await page.waitForURL("**/login*");
    await page.locator(".ready h1").waitFor();
    assert.equal(await page.locator("h1").innerText(),"Login");
    console.log("Signed out redirect passed",path);
  }
  await page.goto("/auth/callback?error=access_denied");
  await page.getByText(/invalid or expired/).waitFor();
  await page.getByRole("button",{name:"Register"}).click();
  await page.getByRole("heading",{name:"Register"}).waitFor();
  await page.getByRole("button",{name:"Forgot password?"}).click();
  await page.getByRole("heading",{name:"Reset password"}).waitFor();
  assert.equal(await page.locator("input[type=password]").count(),0);
  const setup = await page.getByText(/Supabase setup required/).count();
  assert.equal(await page.getByLabel("Email").isDisabled(), Boolean(setup));
  console.log("Invalid callback, signup and reset form transitions passed. Setup required:",Boolean(setup));
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
