import { describe, expect, it } from "vitest";
import { EMPTY } from "../lib/hindi/progress";
import { bins, deal, GAMES, PICS, SKILLS, suggest } from "../lib/hindi/quests";

describe("quest games", () => {
  it("has fifty-one games beside Treasure Hunt, every level's skill named", () => {
    expect(GAMES.length).toBe(51);
    expect([1, ...GAMES.map((g) => g.n)]).toEqual(Array.from({ length: 52 }, (_, i) => i + 1));
    const skills = GAMES.flatMap((g) => g.levels.map((l) => l.skill));
    for (const s of skills) expect(SKILLS[s]).toBeTruthy();
  });
  it("every item can be answered", () => {
    for (const g of GAMES) g.levels.forEach((l, n) => {
      expect(deal(g, n).length).toBe(Math.min(g.rounds, l.items.length));
      for (const it of l.items) {
        const where = `${g.id} ${it.p}`;
        expect(it.x, where).not.toContain(it.a[0]);
        expect(new Set(it.x).size, where).toBe(it.x.length);
        if ((l.scene ?? g.scene) === "pick") expect(it.x.length, where).toBeGreaterThan(0);
        if (g.scene === "spot" || g.scene === "catch" || g.scene === "count" || it.emoji) for (const w of [...it.a, ...it.x]) expect(PICS[w], `${where} ${w}`).toBeTruthy();
        if ((l.scene ?? g.scene) === "repair") expect(it.p.split(" ")[it.bad!], where).toBeTruthy();
        if (g.scene === "grid") {
          const move: Record<string, [number, number]> = { "दाएँ": [0, 1], "बाएँ": [0, -1], "ऊपर": [-1, 0], "नीचे": [1, 0] };
          let r = Math.floor(it.start! / 4), c = it.start! % 4;
          for (const m of it.a) { r += move[m][0]; c += move[m][1]; expect(r >= 0 && r < 4 && c >= 0 && c < 4, where).toBe(true); }
        }
        if (g.id === "matra") expect(it.letters!.map((c, i) => (`${i}${it.a[0].slice(1)}` === it.a[0] ? c + it.a[0].slice(1) : c)).join(""), where).toBe(it.p);
        if (g.id === "matra") expect(it.signs, where).toContain(it.a[0].slice(1));
        if (g.id === "verb" && !l.scene) expect(it.a.every((c) => it.pool!.includes(c)), where).toBe(true);
        if (g.id === "vakya") for (const o of it.alt ?? []) expect([...o].sort()).toEqual([...it.a].sort());
      }
    });
  });
  it("uses every gate in a play", () => {
    const noun = GAMES.find((g) => g.id === "noun")!;
    for (let k = 0; k < 50; k++) expect(new Set(deal(noun, 2).map((i) => i.a[0])).size).toBe(bins(noun.levels[2]).length);
  });
  it("teaches each module over the same five levels, with every round answerable", () => {
    const modules = GAMES.filter((g) => g.module);
    expect(modules.map((g) => g.id).sort()).toEqual(["baatcheet", "bagiya", "file", "haveli", "kaal", "kaan", "karigar", "ling", "marammat", "matra", "noun", "paryay", "sarvanam", "vachan", "vakya", "vartani", "verb", "vilom", "viram"]);
    for (const g of modules) {
      expect(g.levels.map((l) => l.en), g.id).toEqual(["Beginner", "Easy", "Intermediate", "Advanced", "Expert"]);
      for (const level of g.levels) {
        const scene = level.scene ?? g.scene;
        expect(level.items.length, `${g.id} ${level.en}`).toBeGreaterThanOrEqual(4);
        for (const it of level.items) {
          const where = `${g.id} ${level.en} ${it.p}`;
          if (scene === "find") expect([...it.a, ...it.x].sort(), where).toEqual(it.p.replace(/[।?!,]/g, "").split(" ").sort());
          if (scene === "repair") expect(it.p.split(" ")[it.bad!].replace(/[।?!,]+$/, ""), where).not.toBe(it.a[0]);
          if (scene === "order") expect(it.a.join(it.p.includes(" ") ? " " : ""), where).toBe(it.p);
          if (scene === "cauldron") expect(it.signs, where).toContain(it.a[0].slice(1));
          if (scene === "kingdom") for (const gate of [it.a[0], ...it.x]) expect(g.gates![gate], where).toBeTruthy();
        }
      }
    }
  });
  it("suggests a weak skill before a new game", () => {
    expect(suggest(EMPTY)).toEqual({ id: "jadu", why: "new" });
    const skill = { misses: 0, hints: 0, seconds: 0 };
    expect(suggest({ ...EMPTY, skills: { vilom: { ...skill, right: 2, total: 6 }, sangya: { ...skill, right: 6, total: 6 } } })).toEqual({ id: "vilom", why: "practise" });
  });
});
