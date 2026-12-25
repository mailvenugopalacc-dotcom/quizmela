/** Plays a few real games against a running server so the analytics screens have recorded data. Used by phase7_e2e.py. */
import { io } from "socket.io-client";

const [url, email] = process.argv.slice(2);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let cookie = "";
async function api(path: string, body?: unknown) {
  const res = await fetch(`${url}/api/${path}`, { method: body === undefined ? "GET" : "POST", headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
  const data = await res.json();
  if (!res.ok) throw new Error(`${path}: ${data.error}`);
  return data;
}
function client(auth?: string) {
  const s = io(url, { transports: ["websocket"], forceNew: true, extraHeaders: auth ? { cookie: auth } : undefined }) as ReturnType<typeof io> & { view: any };
  s.on("state", (v) => (s.view = v));
  return s;
}
async function until(s: ReturnType<typeof client>, test: (v: any) => boolean) {
  for (let i = 0; i < 2000; i++) { if (s.view && test(s.view)) return; await wait(10); }
  throw new Error(`timed out at ${s.view?.phase}`);
}
async function send(s: ReturnType<typeof client>, event: string, payload: object) {
  const r = await s.timeout(10_000).emitWithAck(event, payload);
  if (r.error) throw new Error(`${event}: ${r.error}`);
}

const q = (text: string, category: string, difficulty: string, right: string, wrong: string[]) =>
  ({ type: "multiple", text, imageUrl: "", videoUrl: "", timeLimit: 30, points: 1000, explanation: "", difficulty, category, options: [right, ...wrong].map((t, i) => ({ text: t, correct: i === 0 })) });
const QUESTIONS = [
  q("Which part of a plant makes its food?", "Science > Plants", "easy", "Leaf", ["Root", "Stem", "Flower"]),
  q("पौधे प्रकाश संश्लेषण में कौन सी गैस छोड़ते हैं?", "Science > Plants", "medium", "ऑक्सीजन", ["नाइट्रोजन", "हीलियम", "मीथेन"]),
  q("At what temperature does water boil at sea level?", "Science > Water", "easy", "100 °C", ["90 °C", "50 °C", "0 °C"]),
  q("What is it called when water vapour turns into droplets?", "Science > Water", "medium", "Condensation", ["Evaporation", "Filtration", "Melting"]),
];
const NAMES = ["Asha", "Ben", "Chitra", "Dev", "Esha", "Farhan", "Gita", "Hari", "Isha", "Jai", "Kiran", "Lata"];

async function main() {
  await api("auth/register", { email, password: "correct horse", name: "Teacher" });
  const { id: quizId } = await api("quizzes", { title: "Plants and water", description: "", category: "Science", tags: [], status: "published", theme: "dark", settings: { randomizeQuestions: false }, questions: QUESTIONS });
  for (let game = 0; game < 3; game++) {
    const { gameId } = await api("games", { quizId });
    const host = client(cookie); // one socket per game, as the app does
    await send(host, "host:join", { gameId });
    await until(host, (v) => v.gameId === gameId);
    const players = [];
    for (const nickname of NAMES) {
      const p = client();
      await send(p, "player:join", { pin: host.view.pin, nickname });
      players.push(p);
    }
    await send(host, "host:command", { command: "start" });
    for (let i = 0; i < QUESTIONS.length; i++) {
      await until(host, (v) => v.phase === "question" && v.index === i);
      for (const [n, p] of players.entries()) {
        await until(p, (v) => v.phase === "question" && v.index === i);
        if ((n + i + game) % 11 === 0) continue; // stays silent
        // later games go better; the boiling question stays tricky
        const right = i === 2 ? (n + game) % 4 === 0 : (n * 7 + i * 3) % 10 < 4 + game * 2;
        const texts = QUESTIONS[i].options.map((o) => o.text);
        const pick = right ? texts[0] : i === 2 ? texts[1] : texts[1 + ((n + i) % 3)];
        await send(p, "player:answer", { index: i, answer: { optionIds: [p.view.question.options.find((o: any) => o.text === pick).id] } });
      }
      await wait(50);
      if (host.view.phase === "question") await send(host, "host:command", { command: "skip" });
      await until(host, (v) => v.phase === "reveal" && v.index === i);
      await send(host, "host:command", { command: "next" });
      await until(host, (v) => v.phase === "leaderboard" || v.phase === "finished");
      if (host.view.phase === "leaderboard") await send(host, "host:command", { command: "next" });
    }
    await until(host, (v) => v.phase === "finished");
    host.disconnect();
    players.forEach((p) => p.disconnect());
  }
  console.log("seeded", quizId);
}
main().catch((e) => { console.error(e); process.exit(1); });
