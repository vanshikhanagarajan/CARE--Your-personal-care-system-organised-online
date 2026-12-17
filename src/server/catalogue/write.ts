import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DataError } from "./http.ts";

// Only imported by server route handlers and local maintenance scripts.
export function writer() {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!secret?.startsWith("sb_secret_") || !url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url))
    throw new DataError(503,"catalogue_writer_unconfigured");
  return createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}

export async function ingest(client:SupabaseClient,kind:"product"|"reference"|"compound",records:unknown[]) {
  const {data,error} = await client.rpc("care_ingest",{kind,records});
  if (error || !Array.isArray(data)) throw new DataError(503,"catalogue_write_failed");
  return data as string[];
}
