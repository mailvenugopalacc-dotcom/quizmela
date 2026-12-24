/** A competitor's key for one tournament, kept in their browser. */
const key = (code: string) => `qm_cup_${code}`;
export const entryKey = (code: string) => { try { return localStorage.getItem(key(code)); } catch { return null; } };
export const keepEntry = (code: string, token: string) => { try { localStorage.setItem(key(code), token); } catch {} };
