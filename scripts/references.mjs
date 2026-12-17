import { readFile } from "node:fs/promises";
import { z } from "zod";

const glossary = "https://publications.europa.eu/resource/cellar/e1a01393-5d26-11f0-a9d0-01aa75ed71a1.0006.03/DOC_1";
const text = z.string().trim().min(1).max(2400);
const reference = z.object({
  inci_name:text, common_name:text.optional(), aliases:z.array(text).default([]),
  functions:z.array(text).default([]), regulatory_references:z.array(text).default([]),
  cas_number:text.optional(), ec_number:text.optional(), source:text, origin:z.url(),
  source_url:z.url(), retrieved_at:z.iso.datetime({offset:true}), license:text
}).strict();

export function validate(row) {
  const r = reference.parse(row);
  if (r.common_name) r.aliases.push(r.common_name);
  r.aliases = [...new Set(r.aliases)].filter(a=>a.toLowerCase()!==r.inci_name.toLowerCase());
  return r;
}

export async function fromFile(path) {
  return z.array(z.unknown()).parse(JSON.parse(await readFile(path,"utf8"))).map(validate);
}

// The annex is a numbered, two-column XHTML table. Reject unexpected markup.
export async function fromEU() {
  const res = await fetch(glossary,{redirect:"error",signal:AbortSignal.timeout(60000)});
  if (!res.ok) throw new Error("EU glossary unavailable: "+res.status);
  const html = await res.text();
  if (!html.includes("GLOSSARY OF COMMON INGREDIENT NAMES")) throw new Error("Unexpected annex");
  const retrieved_at = new Date().toISOString();
  const rows = [];
  for(const [tr] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const cells = Array.from(tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>
      m[1].replace(/<[^>]*>/g,"").replace(/&#(x?[\da-f]+);/gi,(_,v)=>String.fromCodePoint(
        v.startsWith("x")?parseInt(v.slice(1),16):Number(v))).replace(/&amp;/g,"&")
        .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/\s+/g," ").trim());
    if (cells.length !== 2 || !/^\d+$/.test(cells[0])) continue;
    if (/&[a-z]+;/i.test(cells[1])) throw new Error("Unsupported entity at "+cells[0]);
    rows.push(validate({inci_name:cells[1],source:"EU cosmetic label glossary 2025/1175",
      origin:"https://publications.europa.eu",source_url:glossary,retrieved_at,
      regulatory_references:["Decision (EU) 2025/1175, annex entry "+cells[0]],
      license:"European Union, Official Journal 2025/1175. Extracted and whitespace normalized. See EUR-Lex legal notice."}));
  }
  if (rows.length<30000) throw new Error("Incomplete glossary");
  return rows;
}
