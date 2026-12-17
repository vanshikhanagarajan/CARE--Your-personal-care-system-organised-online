import { splitLabel } from "../../lib/label.ts";
export { splitLabel };
import { z } from "zod";
import { DataError, request } from "./http.ts";

export const barcode = z.string().regex(/^\d{8,14}$/);
const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const list = z.array(z.string()).catch([]);
const record = z.object({
  quantity:z.string().catch(""), generic_name:z.string().catch(""),
  code: barcode, product_name: z.string().catch(""), product_name_en: z.string().catch(""),
  brands: z.string().catch(""), categories_tags: list, countries_tags: list,
  image_url: z.string().catch(""), ingredients_text: z.string().catch(""),
  ingredients: z.array(z.object({ text:z.string().trim().min(1) })).catch([]),
});
const categories: [RegExp,string][] = [
  [/toothpaste|dentifrice/,"toothpaste"], [/toothbrush/,"toothbrush"], [/mouthwash/,"mouthwash"],
  [/oral-care|dental/,"oral-care"], [/shampoo|shampoing/,"shampoo"], [/conditioner/,"conditioner"],
  [/hair-care|haircare/,"haircare"], [/body-lotion/,"body-lotion"], [/body-wash|shower-gel/,"body-wash"],
  [/body-care/,"body-care"], [/deodorant/,"deodorant"], [/menstrual/,"menstrual-care"],
  [/personal-hygiene/,"personal-hygiene"], [/sunscreen|sun-cream/,"sunscreen"],
  [/face-cream|moisturi[sz]er/,"moisturizer"], [/skin-care|skincare/,"skincare"]
];

const origin = "https://world.openbeautyfacts.org";
function normalize(raw: unknown) {
  const parsed = record.safeParse(raw);
  if (!parsed.success) return null;
  const p = parsed.data;
  const name = clean(p.product_name) || clean(p.product_name_en);
  if (!name) return null;
  const tags = p.categories_tags.join(" ").toLowerCase();
  const image = /^https:\/\/images\.open(?:beauty|food)facts\.org\//i.test(p.image_url) ? p.image_url : null;
  const labels = p.ingredients.length ? p.ingredients.map(i => clean(i.text)) : splitLabel(p.ingredients_text);
  return { name, brand: clean(p.brands) || null, barcode:p.code,
    category_slug: categories.find(([re])=>re.test(tags))?.[1] ?? null,
    ingredient_text:p.ingredients_text.trim() ? p.ingredients_text : null, labels,
    image_url:image, markets:p.countries_tags, source_categories:p.categories_tags,
    size_text:clean(p.quantity) || null, description:clean(p.generic_name) || null,
    source:"Open Beauty Facts", origin, source_url:origin+"/product/"+p.code,
    retrieved_at:new Date().toISOString(), license:"ODbL 1.0; contents DbCL 1.0; images CC BY-SA 3.0" };
}
export type Product = NonNullable<ReturnType<typeof normalize>>;
const fields = Object.keys(record.shape).join(",");
export async function byCode(code:string) {
  const response = await request(origin+"/api/v2/product/"+barcode.parse(code)+".json?fields="+fields,"barcode");
  if (!response) return null;
  const data = z.object({status:z.coerce.number(),product:z.unknown().optional()}).safeParse(response);
  if (!data.success) throw new DataError(502,"invalid_product_response");
  if (data.data.status === 0) return null;
  const item = normalize(data.data.product);
  if (!item || item.barcode.replace(/^0+/,"") !== code.replace(/^0+/,"")) throw new DataError(422,"incomplete_or_mismatched_product");
  return {...item,barcode:code};
}
export async function searchBeauty(name:string,brand:string) {
  const params = new URLSearchParams({search_terms:[brand,name].filter(Boolean).join(" "),search_simple:"1",
    action:"process",json:"1",page_size:"20",fields});
  const data = z.object({products:z.array(z.unknown())}).safeParse(await request(origin+"/cgi/search.pl?"+params,"search"));
  if (!data.success) throw new DataError(502,"invalid_search_response");
  const fold = (s:string) => s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  const items = data.data.products.map(normalize).filter((p):p is Product=>!!p &&
    fold(p.brand ?? "").includes(fold(brand)) && fold(name).split(/\s+/).every(w=>fold(p.name+" "+(p.brand??"")).includes(w)));
  return [...new Map(items.map(p=>[p.barcode,p])).values()];
}

