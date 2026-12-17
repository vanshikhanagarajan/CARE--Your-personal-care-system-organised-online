import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { configured, key, url } from "@/lib/config";

export async function proxy(request: NextRequest) {
  const login = new URL("/login", request.url);
  if (!configured) return NextResponse.redirect(login);
  let response = NextResponse.next({ request });
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k,v]) => response.headers.set(k,v));
      },
    },
  });
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) {
    const redirect = NextResponse.redirect(login);
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    response = redirect;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/profile/:path*", "/shelf/:path*", "/routine/:path*", "/reset-password"] };
