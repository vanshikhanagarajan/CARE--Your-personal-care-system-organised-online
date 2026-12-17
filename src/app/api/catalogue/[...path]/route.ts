import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { configured } from "@/lib/config";
import { serverClient } from "@/server/session";
import { barcode } from "@/server/catalogue/beauty";
import { DataError, limit } from "@/server/catalogue/http";
import { ingredient, product, search } from "@/server/catalogue/service";

const term = z.string().trim().min(2).max(90).regex(/^[\p{L}\p{M}\d '+&-]+$/u);
const label = z.string().trim().min(2).max(150).regex(/^[\p{L}\p{M}\d ,()+./&'-]+$/u)
  .refine(s=>!s.includes(".."));
function response(body:unknown,status=200) {
  return NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}

export async function GET(req:NextRequest,{params}:{params:Promise<{path:string[]}>}) {
  try {
    if (!configured) throw new DataError(503,"supabase_unconfigured");
    const db = await serverClient(true);
    const {data:{user}} = await db.auth.getUser();
    if (!user) throw new DataError(401,"login_required");
    limit("catalogue",120,60000);
    const {path} = await params;
    const [route,id,sub] = path;
    const query = req.nextUrl.searchParams;
    let data;
    if (route==="search" && path.length===1) {
      const q = query.has("q") ? term.parse(query.get("q")) : "";
      const brand = query.has("brand") ? term.parse(query.get("brand")) : "";
      if (!q && !brand) throw new DataError(400,"name_or_brand_required");
      data = await search(db,q,brand);
    } else if (route==="barcode" && path.length===2) {
      data = await product(db,barcode.parse(id),true);
    } else if (route==="products" && (path.length===2 || (path.length===3 && sub==="ingredients"))) {
      data = await product(db,z.uuid().parse(id),false,!!sub);
    } else if (route==="ingredients" && path.length===1) {
      data = await ingredient(db,label.parse(query.get("name")));
    } else throw new DataError(404,"route_not_found");
    return response({data});
  } catch (e) {
    if (e instanceof z.ZodError) return response({error:"invalid_input"},400);
    if (e instanceof DataError) return response({error:e.message},e.status);
    return response({error:"catalogue_unavailable"},503);
  }
}
