import { notFound } from "next/navigation";
import { Logo } from "../../../components/ui";

/** Starting drafts that describe what the software does. The operator must review them before launch. */
const PAGES: Record<string, { title: string; parts: [string, string][] }> = {
  privacy: { title: "Privacy policy", parts: [
    ["What is stored", "Accounts: name, email and a password hash. Quizzes and media you create. For each game: the nickname a player typed, their answers, response times and score. Files you give the AI generator, until you delete them."],
    ["Who sees it", "A host sees the results of their own games. Public leaderboards show only players who chose to appear. Media files can be opened by anyone who has the exact link."],
    ["Other services", "If the operator enables the AI generator, the material you submit to it is sent to the configured AI provider. Email is sent through the operator's mail provider. YouTube videos in questions load from youtube-nocookie.com."],
    ["Your choices", "Download your data or delete your account from the Account page. The operator may replace guest nicknames in old games with numbers after a set number of days. Tournament audit records are kept."],
  ] },
  terms: { title: "Terms of use", parts: [
    ["Your content", "You keep your rights in what you upload and must have the right to use it. Don't upload unlawful or harmful material, or personal information about others without permission."],
    ["Fair use of the service", "Don't try to break into accounts, cheat in games, overload the service or get around its limits. Accounts that do can be closed."],
    ["AI-generated questions", "They can be wrong. Check every question before you publish it."],
    ["No warranty", "The service is provided as it is, to the extent the law allows."],
  ] },
  cookies: { title: "Cookies", parts: [
    ["One cookie", "Signing in sets a single cookie (qm_session) that keeps you signed in for 14 days. It is needed for the service to work. There are no advertising or tracking cookies."],
    ["Browser storage", "Your browser also remembers small things such as your language and your place in a live game, so you can rejoin."],
  ] },
};

export default async function Page({ params }: { params: Promise<{ page: string }> }) {
  const page = PAGES[(await params).page];
  if (!page) notFound();
  return (
    <main data-theme="light" className="screen">
      <article className="mx-auto grid max-w-2xl gap-4 p-6">
        <Logo />
        <h1 className="text-3xl font-black">{page.title}</h1>
        <p className="card font-semibold">Draft template. The operator of this site must review and complete it before launch.</p>
        <a className="text-link underline" href="/third-party-notices.txt">Open-source licences</a>
        {page.parts.map(([heading, text]) => <section key={heading}><h2 className="text-xl font-extrabold">{heading}</h2><p>{text}</p></section>)}
      </article>
    </main>
  );
}
