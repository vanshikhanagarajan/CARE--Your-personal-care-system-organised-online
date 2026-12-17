import { createBrowserClient } from "@supabase/ssr";
import { key, url } from "./config";

export const browserClient = () => createBrowserClient(url, key);
