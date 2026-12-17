import assert from "node:assert/strict";
import { fields, parseProfile } from "../src/lib/profile.ts";

const form = new FormData();
for (const key of fields) form.set(key, "");
assert.equal(parseProfile(form), null);
form.set("full_name"," Profile test ");
assert.equal(parseProfile(form).p_name,"Profile test");
form.set("allergies","one\r\ntwo\n one ");
form.set("avoid","a, b\nc");
form.set("user_id","ignored");
form.set("email","ignored");
const result = parseProfile(form);
assert.deepEqual(result.p_allergies,["one","two"]);
assert.deepEqual(result.p_avoid,["a, b","c"]);
assert(!("user_id" in result.p_preferences || "email" in result.p_preferences));
form.set("avoid","x".repeat(201));
assert.equal(parseProfile(form),null);
console.log("Optional fields, name, exclusion parsing, identity filtering and limits passed");
