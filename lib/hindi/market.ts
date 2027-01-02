// The market errand: a dialogue state machine. Grandma asks, Ravi sells, the child pays and carries it home.
// Pure data and rules, no graphics. All words are in market.json, one row per line, so a teacher can check them.
import LINES from "./market.json";
import { LANG } from "../lang";

export type LineId = keyof typeof LINES;
export type Item = "aam" | "seb" | "doodh";
export const ORDERS: { item: Item; n: number; price: number }[] = [{ item: "aam", n: 2, price: 4 }, { item: "seb", n: 3, price: 9 }, { item: "doodh", n: 1, price: 5 }];
export const COINS = [1, 2, 5];
// the village is not in every language yet
const said = (id: LineId) => (LINES[id] as unknown as Record<string, string[] | undefined>)[LANG] ?? LINES[id].hi;
export const line = (id: LineId) => ({ text: said(id)[0], roman: said(id)[1], en: LINES[id].en });

export type Node = "ask" | "greet" | "howmany" | "pay" | "thanks" | "home" | "done";
export type Market = { order: number; node: Node; say: LineId; paid: number; chatted: boolean; mistakes: number };
export const WHO: Record<Node, "dadi" | "ravi"> = { ask: "dadi", greet: "ravi", howmany: "ravi", pay: "ravi", thanks: "ravi", home: "dadi", done: "dadi" };
/** `round` is how many errands were finished before, so the shopping list changes each time. */
export const begin = (round: number): Market => {
  const order = round % ORDERS.length;
  return { order, node: "ask", say: `ask.${ORDERS[order].item}`, paid: 0, chatted: false, mistakes: 0 };
};

export function choices(m: Market): LineId[] {
  const { item } = ORDERS[m.order];
  if (m.node === "ask") return ["yes.ji", "again", "yes.sure"];
  if (m.node === "greet") {
    const other = ORDERS[(m.order + 1) % ORDERS.length].item;
    return [...(m.chatted ? [] : ["how" as const]), `want.${other}`, `want.${item}`, `give.${item}`];
  }
  if (m.node === "howmany") return ["n1", "n2", "n3"];
  if (m.node === "thanks") return ["thanks", "no", "thanks.much"];
  return [];
}

/** What the child said. Several answers can be right; a wrong one gets its own reply and another go. */
export function choose(m: Market, c: LineId): Market {
  if (!choices(m).includes(c)) return m;
  const { item, n } = ORDERS[m.order];
  const miss = (say: LineId): Market => ({ ...m, say, mistakes: m.mistakes + 1 });
  if (m.node === "ask") return c === "again" ? { ...m, say: `ask.${item}` } : { ...m, node: "greet", say: "ravi.hello" };
  if (m.node === "greet") {
    if (c === "how") return { ...m, chatted: true, say: "ravi.fine" };
    return c === `want.${item}` || c === `give.${item}` ? { ...m, node: "howmany", say: "ravi.howmany" } : miss("ravi.wrong");
  }
  if (m.node === "howmany") return c === `n${n}` ? { ...m, node: "pay", say: `price.${item}` } : miss("ravi.wrong");
  return c === "no" ? miss("ravi.oh") : { ...m, node: "home", say: `ask.${item}` };
}
export function pay(m: Market, coin: number): Market {
  if (m.node !== "pay") return m;
  const { price } = ORDERS[m.order], paid = m.paid + coin;
  if (paid > price) return { ...m, paid: 0, say: "toomuch", mistakes: m.mistakes + 1 };
  return paid === price ? { ...m, paid, node: "thanks", say: "ravi.here" } : { ...m, paid };
}
export const arrive = (m: Market): Market => (m.node === "home" ? { ...m, node: "done", say: "dadi.done" } : m);
