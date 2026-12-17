import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { byCode, searchBeauty } from "./beauty.ts";
import { compound, confirmedMatch } from "./compound.ts";
import { DataError } from "./http.ts";
import { writer, ingest } from "./write.ts";

const summary = "id,name,brand,barcode,category_slug,image_url,size_text,verification_status,evidence,markets,source_categories,product_source_records(source_url,retrieved_at,data_sources(name,license_notes))";
const detail = `${summary},ingredient_text,description,manufacturer_instructions,materials,ingredient_applicability,product_ingredients(position,label_text,ingredient_id,source_record_id,ingredients(inci_name,cosmetic_functions,pubchem_cid))` as const;

function check(error: unknown) {
  if (error) throw new DataError(503,"catalogue_read_failed");
}

export async function search(db:SupabaseClient, name:string, brand:string) {
  let query = db.from("products").select(summary);
  if (brand) query = query.ilike("brand","%"+brand+"%");
  for (const word of name.split(/\s+/).filter(Boolean)) {
    query = query.or("name.ilike.*"+word+"*,brand.ilike.*"+word+"*");
  }
  const {data,error} = await query.order("name").limit(20);
  check(error);
  if (data?.length) return {source:"catalogue",items:data};
  const items = await searchBeauty(name,brand);
  if (!items.length) return {source:"Open Beauty Facts",items:[]};
  const ids = await ingest(writer(),"product",items);
  const result = await db.from("products").select(summary).in("id",ids);
  check(result.error);
  return {source:"Open Beauty Facts",items:result.data};
}

export async function product(db:SupabaseClient, key:string, byBarcode:boolean, labelsOnly=false) {
  const read = (value=key) => db.from("products").select(detail).eq(byBarcode?"barcode":"id",value)
    .order("position",{referencedTable:"product_ingredients"}).maybeSingle();
  let result = await read();
  check(result.error);
  if (!result.data && byBarcode && (/^0\d{12}$/.test(key) || key.length===12)) {
    result = await read(key.length===12?"0"+key:key.slice(1));
    check(result.error);
  }
  if (!result.data && byBarcode) {
    const item = await byCode(key);
    if (item) {
      await ingest(writer(),"product",[item]);
      result = await read();
      check(result.error);
    }
  }
  const p = result.data;
  if (!p) throw new DataError(404,"product_not_found");
  const status = p.ingredient_applicability==="not_applicable" ? "not_applicable" : p.product_ingredients.length ? "available" : "unavailable";
  if (labelsOnly) return { id:p.id,ingredient_text:p.ingredient_text,items:p.product_ingredients,
    status,sources:p.product_source_records };
  return {...p,ingredient_status:status};
}

const ingredientFields = "*,ingredient_aliases(alias,source_url,retrieved_at),ingredient_source_records(source_url,retrieved_at,details)";
export async function ingredient(db:SupabaseClient, label:string) {
  const match = await db.rpc("care_match",{label});
  check(match.error);
  const row = match.data ? await db.from("ingredients").select(ingredientFields).eq("id",match.data).single() : null;
  check(row?.error);
  const item = row?.data ?? null;
  if (item?.pubchem_cid) return {item,status:"confirmed"};
  const name = item?.inci_name ?? label;
  const candidate = await compound(name);
  if (item && candidate.status === "candidate" && confirmedMatch(candidate,name,item.cas_number)) {
    await ingest(writer(),"compound",[{...candidate,status:"confirmed",ingredient_id:item.id}]);
    return {item:{...item,pubchem_cid:candidate.cid},status:"confirmed",compound:{...candidate,status:"confirmed"}};
  }
  return {item,status:candidate.status,compound:candidate};
}
