"use client";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "../../components/ui";
import { api } from "../../lib/client";

/** A button, not an automatic call: mail scanners open links, and the link works only once. */
export default function Page() {
  const [result, setResult] = useState("");
  return (
    <main data-theme="light" className="screen grid place-content-center justify-items-center gap-4 p-6">
      <Logo />
      <div className="card grid w-80 gap-3">
        <h1 className="text-2xl font-black">Confirm your email</h1>
        {result ? <p role="status" className="font-semibold">{result}</p>
          : <button className="btn btn-main" onClick={() => api("auth/verify", "POST", { token: location.hash.slice(1) }).then(() => setResult("Thanks, your email is confirmed."), (e) => setResult(e.message))}>Confirm</button>}
        <Link href="/host" className="text-sm text-muted underline">Go to QuizMela</Link>
      </div>
    </main>
  );
}
