import { connection } from "next/server";
import { Logo } from "../../components/ui";

export default async function Page() {
  await connection(); // read SUPPORT_EMAIL when the page is asked for, not when the app is built
  const email = process.env.SUPPORT_EMAIL;
  return (
    <main data-theme="light" className="screen">
      <div className="mx-auto grid max-w-2xl gap-4 p-6">
        <Logo />
        <h1 className="text-3xl font-black">Help and support</h1>
        <p><b>Can't join a game?</b> Check the six-digit PIN and that the host is still in the lobby.</p>
        <p><b>Dropped out mid-game?</b> Reload the page on the same device to get your place back.</p>
        <p><b>Forgot your password?</b> <a className="underline" href="/reset">Ask for a reset link</a>.</p>
        <p>{email ? <>Still stuck? Write to <a className="underline" href={`mailto:${email}`}>{email}</a>.</> : "Still stuck? Contact the person who runs this site."}</p>
      </div>
    </main>
  );
}
