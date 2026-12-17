import { byCode, searchBeauty } from "../src/server/catalogue/beauty.ts";
import { compound } from "../src/server/catalogue/compound.ts";
const [mode,value,brand=""] = process.argv.slice(2);
if (!value || !["barcode","search","ingredient"].includes(mode)) throw new Error("Use barcode CODE, search NAME [BRAND] or ingredient NAME");
const data = mode==="barcode" ? await byCode(value) : mode==="search" ? await searchBeauty(value,brand) : await compound(value);
console.dir(data,{depth:null,maxArrayLength:30});
