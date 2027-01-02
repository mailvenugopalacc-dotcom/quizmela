"use client";
// For children who cannot read yet: says every word on the screen, one after another, lighting each as it goes.
import { Icon } from "./Icon";
import { speak } from "../../lib/hindi/speech";
import { tr } from "../../lib/lang";

const SCRIPT = /[\u0900-\u0963\u0966-\u097F\u0B80-\u0D7F]/;

/** What is on screen to read, in order: one entry per button, or per element for plain text. */
function lines(): [HTMLElement, string][] {
  const found = new Map<HTMLElement, string[]>();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const parent = n.parentElement!;
    if (!SCRIPT.test(n.textContent!) || parent.closest("[data-readall],.sr-only,script,style") || !parent.checkVisibility()) continue;
    const el = parent.closest<HTMLElement>("button") ?? parent;
    found.set(el, [...(found.get(el) ?? []), n.textContent!.trim()]);
  }
  return [...found].map(([el, words]) => [el, words.join(" ")]);
}

const unlight = () => document.querySelectorAll("[data-reading]").forEach((e) => e.removeAttribute("data-reading"));

export default function ReadAll({ inline }: { inline?: boolean }) {
  const read = () => {
    const all = lines();
    const next = (i: number) => {
      unlight();
      if (i >= all.length) return;
      all[i][0].setAttribute("data-reading", "");
      speak(all[i][1], false, "hi-IN", 1, () => next(i + 1));
    };
    // a touch anywhere else ends the reading, so take the light away with it
    addEventListener("pointerdown", unlight, { once: true });
    next(0);
  };
  // in a lesson it sits in the top row; elsewhere it floats in the bottom corner, beside the tabs
  return <button type="button" data-readall className={`no-print btn btn-icon z-50 text-2xl ${inline ? "relative" : "fixed right-2 bottom-2"}`} aria-label={tr("सब सुनाओ", "ಎಲ್ಲಾ ಹೇಳು", "అన్నీ వినిపించు", "எல்லாம் சொல்", "എല്ലാം പറയൂ", "সব শোনাও", "सगळे ऐकव")} onClick={read}><Icon e="👂" /></button>;
}
