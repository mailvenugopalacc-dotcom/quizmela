"use client";
import { Play, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../lib/client";
import { DEFAULT_RULES, MODES, rulesSchema, SPECIALS, TEAM_COLORS, TEAM_NAMES, type Mode, type Rules, type Special } from "../lib/rules";
import { AVATARS } from "../lib/avatars";
import { BASE_AVATARS } from "../lib/cosmetics";
import { useToast } from "./Providers";
import { Avatar, Modal } from "./ui";

export const Num = ({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) => (
  <label className="text-sm font-semibold">{label}<input type="number" className="input" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} /></label>
);

/** The scoring and round rules of one game. Saved sets can be reused for games and tournaments. */
export function RulesForm({ rules, onChange }: { rules: Rules; onChange: (r: Rules) => void }) {
  const toast = useToast();
  const [presets, setPresets] = useState<{ id: string; name: string; rules: Rules }[]>([]);
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState("");
  const set = (patch: Partial<Rules>) => onChange({ ...rules, ...patch });
  const load = () => api("presets").then(setPresets, () => {});
  useEffect(() => { void load(); }, []);

  async function save() {
    try {
      await api("presets", "POST", { name, rules });
      setName(""); await load(); toast("Rules saved");
    } catch (e) { toast((e as Error).message, true); }
  }

  return (
    <div className="grid gap-4">
      {presets.length > 0 && (
        <div className="flex gap-2">
          <select className="input" aria-label="Saved rules" value={chosen} onChange={(e) => {
            setChosen(e.target.value);
            const p = presets.find((x) => x.id === e.target.value);
            if (p) onChange(rulesSchema.parse(p.rules));
          }}><option value="">Saved rules…</option>{presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          {chosen && <button type="button" className="btn btn-icon" aria-label="Delete saved rules" onClick={async () => { await api(`presets/${chosen}`, "DELETE"); setChosen(""); await load(); }}><Trash2 size={16} /></button>}
        </div>
      )}
      <fieldset className="grid gap-1">
        <legend className="mb-1 font-bold">Scoring mode</legend>
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="radio" name="mode" className="size-5 accent-rani" checked={rules.mode === m} onChange={() => set({ mode: m })} />
            <span><b>{MODES[m][0]}</b> <span className="text-sm text-muted">{MODES[m][1]}</span></span></label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        {rules.mode === "survival" && <Num label="Lives" value={rules.lives} min={1} max={5} onChange={(lives) => set({ lives })} />}
        {rules.mode === "stakes" && <Num label="Largest bet" value={rules.wagerMax} min={100} max={2000} step={100} onChange={(wagerMax) => set({ wagerMax })} />}
        {rules.mode !== "accuracy" && rules.mode !== "streak" && <><Num label="Streak bonus per step" value={rules.streakStep} min={0} max={500} step={50} onChange={(streakStep) => set({ streakStep })} />
          <Num label="Streak bonus limit" value={rules.streakCap} min={0} max={2000} step={100} onChange={(streakCap) => set({ streakCap })} /></>}
        <Num label="Perfect-round bonus" value={rules.roundBonus} min={0} max={2000} step={100} onChange={(roundBonus) => set({ roundBonus })} />
        <Num label="Questions per round" value={rules.roundSize} min={2} max={20} onChange={(roundSize) => set({ roundSize })} />
      </div>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={rules.difficulty} onChange={(e) => set({ difficulty: e.target.checked })} /> Harder questions are worth more</label>
      {rules.difficulty && (
        <div className="grid grid-cols-3 gap-2">
          {(["easy", "medium", "hard"] as const).map((d) => <Num key={d} label={`${d} ×`} value={rules.multipliers[d]} min={0.5} max={3} step={0.25} onChange={(n) => set({ multipliers: { ...rules.multipliers, [d]: n } })} />)}
        </div>
      )}
      <fieldset className="grid gap-1">
        <legend className="mb-1 font-bold">Special rounds</legend>
        {(Object.keys(SPECIALS) as Special[]).map((s) => (
          <label key={s} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={rules.specials.includes(s)}
            onChange={(e) => set({ specials: e.target.checked ? [...rules.specials, s] : rules.specials.filter((x) => x !== s) })} />
            <span><b>{SPECIALS[s][0]}</b> <span className="text-sm text-muted">{SPECIALS[s][1]}</span></span></label>
        ))}
      </fieldset>
      <div className="flex gap-2">
        <input className="input" aria-label="Name for these rules" placeholder="Save these rules as…" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn" disabled={!name.trim()} onClick={save}><Save size={16} aria-hidden /> Save</button>
      </div>
    </div>
  );
}

const teamDefault = (i: number) => ({ name: TEAM_NAMES[i], color: TEAM_COLORS[i], avatar: [1, 0, 4, 3, 10, 9, 7, 2][i] });

export function TeamsForm({ teams, onChange }: { teams: Rules["teams"]; onChange: (t: Rules["teams"]) => void }) {
  const set = (patch: Partial<NonNullable<Rules["teams"]>>) => onChange({ ...teams!, ...patch });
  const team = (i: number, patch: object) => set({ list: teams!.list.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-bold">Teams</legend>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={!!teams}
        onChange={(e) => onChange(e.target.checked ? { list: [0, 1].map(teamDefault), assign: "auto", maxSize: 20, scoring: "average", bonus: 100, allowSwitch: false } : null)} /> Team battle</label>
      {teams && (
        <>
          <Num label="Number of teams" value={teams.list.length} min={2} max={8} onChange={(n) => set({ list: Array.from({ length: Math.min(8, Math.max(2, n || 2)) }, (_, i) => teams.list[i] ?? teamDefault(i)) })} />
          {teams.list.map((x, i) => (
            <div key={i} className="flex items-center gap-2">
              <Avatar id={x.avatar} size={32} />
              <input className="input" aria-label={`Name of team ${i + 1}`} value={x.name} maxLength={30} onChange={(e) => team(i, { name: e.target.value })} />
              <input type="color" className="size-11 shrink-0 cursor-pointer rounded-xl" aria-label={`Colour of team ${i + 1}`} value={x.color} onChange={(e) => team(i, { color: e.target.value })} />
              <select className="input w-28!" aria-label={`Avatar of team ${i + 1}`} value={x.avatar} onChange={(e) => team(i, { avatar: Number(e.target.value) })}>{AVATARS.slice(0, BASE_AVATARS).map((a, k) => <option key={a.name} value={k}>{a.name}</option>)}</select>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-semibold">Assignment<select className="input" value={teams.assign} onChange={(e) => set({ assign: e.target.value as "auto" | "manual" })}><option value="auto">Automatic</option><option value="manual">Host assigns</option></select></label>
            <label className="text-sm font-semibold">Team score<select className="input" value={teams.scoring} onChange={(e) => set({ scoring: e.target.value as "average" | "sum" })}><option value="average">Members' average</option><option value="sum">Members' total</option></select></label>
            <Num label="Largest team" value={teams.maxSize} min={2} max={20} onChange={(maxSize) => set({ maxSize })} />
            <Num label="Bonus when all are right" value={teams.bonus} min={0} max={1000} step={50} onChange={(bonus) => set({ bonus })} />
          </div>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={teams.allowSwitch} onChange={(e) => set({ allowSwitch: e.target.checked })} /> Players may switch teams during the game</label>
        </>
      )}
    </fieldset>
  );
}

export default function GameSetup({ quiz, onClose }: { quiz: { id: string; title: string }; onClose: () => void }) {
  const router = useRouter();
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function start(e: React.FormEvent) {
    e.preventDefault();
    const ok = rulesSchema.safeParse(rules);
    if (!ok.success) return setError(ok.error.issues[0].message);
    setBusy(true); setError("");
    try {
      const { gameId } = await api("games", "POST", { quizId: quiz.id, rules: ok.data });
      router.push(`/game/${gameId}/host`);
    } catch (x) { setError((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title={`Game options: ${quiz.title}`} onClose={onClose}>
      <form onSubmit={start} className="grid gap-4">
        <RulesForm rules={rules} onChange={setRules} />
        <TeamsForm teams={rules.teams} onChange={(teams) => setRules({ ...rules, teams })} />
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
        <button className="btn btn-go btn-big" disabled={busy}><Play aria-hidden /> Start game</button>
      </form>
    </Modal>
  );
}
