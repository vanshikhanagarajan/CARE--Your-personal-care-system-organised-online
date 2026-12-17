export const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
export const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
export const configured = /^https:\/\/[a-z0-9.-]+\/?$/i.test(url) && key.startsWith("sb_publishable_");
