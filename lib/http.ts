/** Request guards shared by the server and the API routes. */
export const MB = 1024 * 1024;

/** A browser's Origin header must name this host. No header (not a browser) is fine; "null" or junk is not. */
export function sameOrigin(origin: string | null | undefined, host: string | null | undefined) {
  if (!origin) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

/** The most a request body may be. Only the upload routes take large ones. */
export function bodyLimit(path: string) {
  if (path === "/api/upload") return 51 * MB; // a 50 MB video plus form fields
  if (path === "/api/ai-gen/sources") return 26 * MB;
  if (path === "/api/quizzes/import") return 5 * MB;
  return MB;
}
