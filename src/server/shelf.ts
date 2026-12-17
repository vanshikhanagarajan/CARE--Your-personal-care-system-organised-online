"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAccount } from "./session";
import { barcode } from "./catalogue/beauty";

const notes = z.string().trim().max(1000);
const action = z.discriminatedUnion("kind",[
  z.object({kind:z.literal("add"),product:z.uuid()}),
  z.object({kind:z.literal("remove"),id:z.uuid()}),
  z.object({kind:z.literal("notes"),id:z.uuid(),notes}),
  z.object({kind:z.literal("demo")}),
  z.object({kind:z.literal("manual"),id:z.uuid().optional(),name:z.string().trim().min(1).max(160),
    barcode:barcode.or(z.literal("")),category:z.string().max(80),ingredients:z.string().max(10000),notes}),
]);
export type ShelfChange = z.infer<typeof action>;

export async function changeShelf(input:ShelfChange) {
  const {client,user} = await requireAccount();
  const parsed = action.safeParse(input);
  if (!parsed.success) return {error:"Check the product name, barcode and field lengths."};
  const change = parsed.data;
  const table = () => client.from("user_products");
  const own = {user_id:user.id};
  const duplicate = {error:"Already on your shelf."};
  let result;
  let message = "Changes saved.";
  if(change.kind==="demo"){
    if(process.env.NODE_ENV!=="development") return {error:"Development only."};
    const {data} = await client.from("products").select("id,barcode").not("seed_position","is",null);
    if(data?.length!==30) return {error:"The 30-product import must finish first."};
    const manual = await table().select("custom_barcode").match(own).is("product_id",null);
    if(manual.error) return {error:"Could not check your shelf."};
    const batch = data.filter(p=>!p.barcode || !manual.data.some(r=>r.custom_barcode===p.barcode));
    if(!batch.length) return duplicate;
    result = await table().upsert(batch.map(p=>({...own,product_id:p.id})),{
      onConflict:"user_id,product_id",ignoreDuplicates:true}).select("id");
    message = "Added "+(result.data?.length??0)+" products. Existing items kept.";
  } else if(change.kind==="add"){
    const {data} = await client.from("products").select("barcode").eq("id",change.product).single();
    if(!data) return {error:"Product unavailable."};
    if(data.barcode && (await table().select("id").match(own).eq("custom_barcode",data.barcode)).data?.length) return duplicate;
    result = await table().insert({...own,product_id:change.product}).select("id").single();
    message = "Added to My Shelf.";
  } else if(change.kind==="remove"){
    result = await table().delete().match({...own,id:change.id}).select("id").single();
    message = "Removed from My Shelf.";
  } else if(change.kind==="notes"){
    result = await table().update({notes:change.notes}).match({...own,id:change.id}).select("id").single();
  } else {
    if(change.barcode) {
      const {data,error} = await table().select("products!inner(barcode)").match(own).eq("products.barcode",change.barcode);
      if(error) return {error:"Could not check the barcode."};
      if(data.length) return duplicate;
    }
    const values = {custom_name:change.name,custom_barcode:change.barcode||null,
      category_slug:change.category||null,custom_ingredients:change.ingredients||null,notes:change.notes};
    result = change.id ? await table().update(values).match({...own,id:change.id}).is("product_id",null).select("id").single()
      : await table().insert({...own,...values}).select("id").single();
    if(!change.id) message = "Added to My Shelf.";
  }
  if(result.error) return result.error.code==="23505" ? duplicate : {error:"Could not save. Refresh and try again."};
  revalidatePath("/shelf");
  return {message};
}
