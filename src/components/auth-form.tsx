"use client";

import {Eye,EyeOff,LogOut} from "lucide-react";
import { useState, type FormEvent } from "react";
import { browserClient } from "@/lib/browser";
import { configured } from "@/lib/config";

type Mode = "Login" | "Register" | "Reset password" | "Change password";

export function AuthForm({ initial, notice = "" }: { initial: Mode; notice?: string }) {
  const [visible,reveal]=useState(false);
  const [mode, setMode] = useState(initial);
  const [message, setMessage] = useState(notice);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setMessage("");
    try {
      const { auth } = browserClient();
      const callback = location.origin + "/auth/callback";
      if (mode === "Register") {
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: callback } });
        if (error) return setMessage(error.message);
        if (!data.session) return setMessage("Check your email for a confirmation link. Open it in this browser, or log in if already registered.");
      } else if (mode === "Reset password") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callback + "?flow=reset" });
        return setMessage(error?.message ?? "If the account exists, open the reset email in this browser.");
      } else if (mode === "Change password") {
        const { error } = await auth.updateUser({ password });
        if (error) return setMessage(error.message);
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) return setMessage(error.message);
      }
      location.replace("/profile");
    } catch {
      setMessage("Could not reach Supabase. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h1>{mode}</h1>
    {!configured && <p role="alert">Supabase setup required. Add the project URL and publishable key to .env.local and restart CARE.</p>}
    <form key={mode} onSubmit={submit}>
      <fieldset disabled={!configured || busy} className="grid gap-4">
        {mode !== "Change password" && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
        {mode !== "Reset password" && <div className="secret"><label>Password<input name="password" type={visible?"text":"password"} required minLength={mode === "Login" ? 1 : 8} autoComplete={mode === "Login" ? "current-password" : "new-password"} /></label><button type="button" aria-label={visible?"Hide password":"Show password"} onClick={()=>reveal(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div>}
        <button className="primary">{busy ? "Please wait…" : mode}</button>
      </fieldset>
    </form>
    <p className="auth-message" role="status">{message}</p>
    {mode !== "Change password" && (["Login","Register","Reset password"] as const).filter(m => m !== mode).map(m =>
      <button className="mr-5 underline" key={m} disabled={busy} onClick={() => { reveal(false); setMode(m); setMessage(""); }}>{m === "Reset password" ? "Forgot password?" : m}</button>)}
  </>;
}

export function Logout() {
  const [message, setMessage] = useState("");
  return <button onClick={async () => {
    try {
      const { error } = await browserClient().auth.signOut({ scope: "local" });
      if (!error) return location.replace("/login");
    } catch { /* Keep the current page available for a retry. */ }
    setMessage("Logout failed. Retry");
  }}><LogOut size={17}/>{message || "Logout"}</button>;
}
