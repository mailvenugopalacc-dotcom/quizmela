// Which language this page is. /kannada, /telugu, /tamil and /malayalam are those apps; everything else is Hindi. Read once, when the page loads.
export const KN = typeof window !== "undefined" && window.location.pathname.startsWith("/kannada");
export const TE = typeof window !== "undefined" && window.location.pathname.startsWith("/telugu");
export const TA = typeof window !== "undefined" && window.location.pathname.startsWith("/tamil");
export const ML = typeof window !== "undefined" && window.location.pathname.startsWith("/malayalam");
/** The Hindi text, or its Kannada, Telugu, Tamil or Malayalam one on that page. Parts not yet in a language pass nothing for it. */
export const tr = <T,>(hi: T, kn: T, te?: T, ta?: T, ml?: T): T => (ML ? (ml ?? hi) : TA ? (ta ?? hi) : TE ? (te ?? hi) : KN ? kn : hi);
export const LANG = tr("hi", "kn", "te", "ta", "ml");
