// Which language this page is. /kannada is the Kannada app; everything else is Hindi. Read once, when the page loads.
export const KN = typeof window !== "undefined" && window.location.pathname.startsWith("/kannada");
/** The Hindi text, or its Kannada one on the Kannada page. */
export const tr = <T,>(hi: T, kn: T): T => (KN ? kn : hi);
export const LANG = tr("hi", "kn");
