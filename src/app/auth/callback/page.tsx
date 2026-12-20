"use client";
import { useEffect, useState } from "react";
import { IS_DEMO } from "@/lib/store";
import { supabase } from "@/lib/store/supabase";

/** Discord sends people back here. Finish the login, sync their Discord roles, then continue. */
export default function AuthCallback() {
  const [msg, setMsg] = useState("Logging you in…");
  useEffect(() => {
    if (IS_DEMO) { window.location.replace("/"); return; }
    (async () => {
      const sb = supabase();
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/";
      const code = params.get("code");
      if (code) {
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (error && !(await sb.auth.getSession()).data.session) { setMsg(`Login failed: ${error.message}`); return; }
      }
      const { data } = await sb.auth.getSession();
      if (!data.session) { setMsg("Login was cancelled."); return; }
      const res = await fetch("/api/auth/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
        body: JSON.stringify({ provider_token: data.session.provider_token ?? null }),
      });
      if (!res.ok) {
        // fail closed: if we couldn't check who this is, don't let them in
        const body = await res.json().catch(() => ({}));
        await sb.auth.signOut();
        setMsg(res.status === 403
          ? body.error ?? "This calendar is for server members only."
          : `Login couldn't be completed: ${body.error ?? `server error ${res.status}`}`);
        return;
      }
      window.location.replace(next);
    })();
  }, []);
  return <main className="page"><div className="gate panel"><h2>{msg}</h2><a href="/">Back to the calendar</a></div></main>;
}
