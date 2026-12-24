import { Gamepad2, Presentation } from "lucide-react";
import Link from "next/link";

export default function Home() {
  return (
    <main className="screen grid place-content-center gap-6 p-6 text-center">
      <h1 className="text-6xl font-black tracking-tight">Quiz<span className="text-accent">Mela</span></h1>
      <p className="text-muted">Live quiz games for classrooms and events</p>
      <div className="flex flex-wrap justify-center gap-4">
        <Link className="btn btn-go px-8 py-4 text-xl" href="/join"><Gamepad2 /> Join a game</Link>
        <Link className="btn btn-main px-8 py-4 text-xl" href="/host"><Presentation /> Host a quiz</Link>
      </div>
    </main>
  );
}
