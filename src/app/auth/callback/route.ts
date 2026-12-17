import { NextRequest, NextResponse } from "next/server";
import { configured } from "@/lib/config";
import { serverClient } from "@/server/session";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  let path = "/login?invalid=1";
  if (configured && code) {
    const client = await serverClient(true);
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) path = params.get("flow") === "reset" ? "/reset-password" : "/profile";
  }
  const response = NextResponse.redirect(new URL(path, request.url));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
