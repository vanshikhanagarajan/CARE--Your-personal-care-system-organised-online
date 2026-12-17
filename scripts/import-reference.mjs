import { fromFile, fromEU } from "./references.mjs";
import { writer, ingest } from "../src/server/catalogue/write.ts";

const [path,...options] = process.argv.slice(2);
if (!path) throw new Error("Specify --eu or a licensed JSON file; optional --name=... and --apply");
const all = path === "--eu" ? await fromEU() : await fromFile(path);
const name = options.find(s=>s.startsWith("--name="))?.slice(7);
const rows = name ? all.filter(r=>r.inci_name.toLowerCase()===name.toLowerCase()) : all;
if (!rows.length) throw new Error("No matching records");
console.log("Validated",all.length,"selected",rows.length,"first record",rows[0]);
if (options.includes("--apply")) {
  const client = writer();
  for(let i=0;i<rows.length;i+=200) {
    await ingest(client,"reference",rows.slice(i,i+200));
    console.log("Imported", Math.min(i+200,rows.length));
  }
} else console.log("Dry run only");
