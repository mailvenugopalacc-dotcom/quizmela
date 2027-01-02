// Which language this page is. /kannada, /telugu, /tamil, /malayalam, /bengali and /marathi are those apps; everything else is Hindi. Read once, when the page loads.
export const KN = typeof window !== "undefined" && window.location.pathname.startsWith("/kannada");
export const TE = typeof window !== "undefined" && window.location.pathname.startsWith("/telugu");
export const TA = typeof window !== "undefined" && window.location.pathname.startsWith("/tamil");
export const ML = typeof window !== "undefined" && window.location.pathname.startsWith("/malayalam");
export const BN = typeof window !== "undefined" && window.location.pathname.startsWith("/bengali");
export const MR = typeof window !== "undefined" && window.location.pathname.startsWith("/marathi");
/** Only the lesson worlds are in these languages so far, so their other sections are hidden. */
export const LESSONS_ONLY = BN || MR;
/** The Hindi text, or its Kannada, Telugu, Tamil, Malayalam, Bengali or Marathi one on that page. Parts not yet in a language pass nothing for it. */
export const tr = <T,>(hi: T, kn: T, te?: T, ta?: T, ml?: T, bn?: T, mr?: T): T => (MR ? (mr ?? hi) : BN ? (bn ?? hi) : ML ? (ml ?? hi) : TA ? (ta ?? hi) : TE ? (te ?? hi) : KN ? kn : hi);
export const LANG = tr("hi", "kn", "te", "ta", "ml", "bn", "mr");
