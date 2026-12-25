"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "../../components/ui";
import { api } from "../../lib/client";

/** Without a token: ask for a link. With one (from the email): choose a new password. */
export default function Page() {
  const [token, setToken] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const read = () => { setToken(location.hash.slice(1)); setDone(""); setError(""); };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(token ? "auth/reset" : "auth/forgot", "POST", token ? { ...body, token } : body);
      setDone(token ? "Password changed. You can sign in now." : "If that address has an account, a reset link is on its way.");
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <main data-theme="light" className="screen grid place-content-center justify-items-center gap-4 p-6">
      <Logo />
      <form onSubmit={submit} className="card grid w-80 gap-3">
        <h1 className="text-2xl font-black">{token ? "Choose a new password" : "Reset your password"}</h1>
        {done ? <p role="status" className="font-semibold">{done}</p> : <>
          {token ? <input className="input" name="password" type="password" aria-label="New password" placeholder="New password (8+ characters)" minLength={8} autoComplete="new-password" required />
            : <input className="input" name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="email" required />}
          {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
          <button className="btn btn-main">{token ? "Save password" : "Email me a link"}</button>
        </>}
        <Link href="/host" className="text-sm text-muted underline">Back to sign in</Link>
      </form>
    </main>
  );
}
