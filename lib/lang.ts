// Which language this page is. /kannada and /telugu are those apps; everything else is Hindi. Read once, when the page loads.
export const KN = typeof window !== "undefined" && window.location.pathname.startsWith("/kannada");
export const TE = typeof window !== "undefined" && window.location.pathname.startsWith("/telugu");
/** The Hindi text, or its Kannada or Telugu one on that page. Parts not yet in Telugu pass no third one. */
export const tr = <T,>(hi: T, kn: T, te?: T): T => (TE ? (te ?? hi) : KN ? kn : hi);
export const LANG = tr("hi", "kn", "te");
