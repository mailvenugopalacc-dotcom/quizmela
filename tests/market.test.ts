import { expect, test } from "vitest";
import LINES from "../lib/hindi/market.json";
import { arrive, begin, choices, choose, ORDERS, pay, type LineId, type Market } from "../lib/hindi/market";

const run = (m: Market, ...said: LineId[]) => said.reduce(choose, m);

test("a whole errand, with either way of asking", () => {
  for (const ask of ["want.aam", "give.aam"] as const) {
    let m = run(begin(0), "again", "yes.ji", "how", ask, "n2");
    expect(m.node).toBe("pay");
    m = pay(pay(m, 2), 2);
    m = arrive(run(m, "thanks"));
    expect(m).toMatchObject({ node: "done", mistakes: 0, say: "dadi.done" });
  }
});
test("wrong answers stay put and can be tried again", () => {
  const greet = run(begin(0), "yes.sure");
  expect(run(greet, "want.seb")).toMatchObject({ node: "greet", say: "ravi.wrong", mistakes: 1 });
  const count = run(greet, "want.aam");
  expect(run(count, "n3")).toMatchObject({ node: "howmany", mistakes: 1 });
  const over = pay(pay(run(count, "n2"), 2), 5);
  expect(over).toMatchObject({ node: "pay", paid: 0, say: "toomuch", mistakes: 1 });
  const thanks = pay(pay(over, 2), 2);
  expect(run(thanks, "no")).toMatchObject({ node: "thanks", say: "ravi.oh" });
  expect(arrive(thanks).node).toBe("thanks");
});
test("small talk is offered once, and answers not on offer are ignored", () => {
  const m = run(begin(0), "yes.ji", "how");
  expect(choices(m)).not.toContain("how");
  expect(run(m, "thanks")).toBe(m);
});
test("the shopping list changes each time and every order can be paid exactly", () => {
  expect([0, 1, 2, 3].map((n) => begin(n).order)).toEqual([0, 1, 2, 0]);
  ORDERS.forEach((_o, i) => expect(pay({ ...begin(i), node: "pay" }, 1).paid).toBe(1));
});
test("every line has a Hindi, Kannada and Telugu form in its own script", () => {
  for (const [id, l] of Object.entries(LINES)) {
    expect(l.hi[0], id).toMatch(/[\u0900-\u097f]/);
    expect(l.kn[0], id).toMatch(/[\u0c80-\u0cff]/);
    expect(l.te[0], id).toMatch(/[\u0c00-\u0c7f]/);
    for (const k of [l.hi[1], l.kn[1], l.te[1], l.en]) expect(k, id).toBeTruthy();
  }
});
