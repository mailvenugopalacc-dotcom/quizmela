export const AVATARS = [
  { name: "Peacock", color: "#0e7490" }, { name: "Tiger", color: "#d97706" }, { name: "Lotus", color: "#c4165c" },
  { name: "Parrot", color: "#15803d" }, { name: "Elephant", color: "#64748b" }, { name: "Kite", color: "#7c3aed" },
  { name: "Mango", color: "#ca8a04" }, { name: "Rocket", color: "#dc2626" }, { name: "Moon", color: "#1d4ed8" },
  { name: "Panda", color: "#334155" }, { name: "Fox", color: "#c2410c" }, { name: "Star", color: "#9d174d" },
] as const;
const ADJECTIVES = { en: ["Happy", "Clever", "Brave", "Swift", "Sunny", "Lucky", "Mighty", "Jolly"], hi: ["खुश", "चतुर", "वीर", "तेज़", "नन्हा", "प्यारा", "होशियार", "मस्त"] };
const NOUNS = { en: ["Peacock", "Tiger", "Lotus", "Parrot", "Mango", "Rocket", "Panda", "Fox"], hi: ["मोर", "शेर", "कमल", "तोता", "आम", "तारा", "हाथी", "चीता"] };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export const randomNickname = (lang: "en" | "hi") => `${pick(ADJECTIVES[lang])} ${pick(NOUNS[lang])} ${1 + Math.floor(Math.random() * 99)}`;
