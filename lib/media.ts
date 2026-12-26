import { q } from "./db";
import { newToken } from "./security";
import { getFile, putFile, removeFile } from "./storage";
import type { Quiz } from "./types";

export class MediaError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export const MAX_IMAGE = 5 * 1024 * 1024;
export const MAX_VIDEO = 50 * 1024 * 1024;

const at = (bytes: Uint8Array, sig: number[], from: number) => sig.every((b, i) => bytes[from + i] === b);
/** File type from its first bytes; the name and the browser's claim are ignored. */
export function sniff(b: Uint8Array): { ext: string; mime: string; kind: "image" | "video" } | null {
  if (at(b, [0x89, 0x50, 0x4e, 0x47], 0)) return { ext: "png", mime: "image/png", kind: "image" };
  if (at(b, [0xff, 0xd8, 0xff], 0)) return { ext: "jpg", mime: "image/jpeg", kind: "image" };
  if (at(b, [0x47, 0x49, 0x46, 0x38], 0)) return { ext: "gif", mime: "image/gif", kind: "image" };
  if (at(b, [0x52, 0x49, 0x46, 0x46], 0) && at(b, [0x57, 0x45, 0x42, 0x50], 8)) return { ext: "webp", mime: "image/webp", kind: "image" };
  if (at(b, [0x66, 0x74, 0x79, 0x70], 4)) return { ext: "mp4", mime: "video/mp4", kind: "video" };
  if (at(b, [0x1a, 0x45, 0xdf, 0xa3], 0)) return { ext: "webm", mime: "video/webm", kind: "video" };
  return null;
}

export type Asset = { id: string; name: string; url: string; kind: "image" | "video"; size: number; width: number | null; height: number | null; duration: number | null; used: number };

export async function addMedia(ownerId: string, file: File, meta: { width?: number; height?: number; duration?: number }) {
  if (file.size > MAX_VIDEO) throw new MediaError("Videos must be 50 MB or smaller", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) throw new MediaError("Use a PNG, JPG, GIF or WebP image, or an MP4 or WebM video", 415);
  if (type.kind === "image" && bytes.length > MAX_IMAGE) throw new MediaError("Images must be 5 MB or smaller", 413);
  const quota = (Number(process.env.MEDIA_QUOTA_MB) || 500) * 1024 * 1024;
  const [held] = await q(`select coalesce(sum(size),0)::bigint n from media_assets where owner_id=$1`, [ownerId]);
  if (Number(held.n) + bytes.length > quota) throw new MediaError("Your media library is full. Delete files you no longer use.", 413);
  const stored = `${newToken().slice(0, 24)}.${type.ext}`;
  await putFile(stored, bytes, type.mime);
  const num = (n?: number) => (Number.isFinite(n) && n! > 0 && n! < 100_000 ? n! : null);
  const [row] = await q(`insert into media_assets(owner_id,name,file,kind,mime,size,width,height,duration) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [ownerId, (file.name || "upload").normalize("NFC").slice(0, 120), stored, type.kind, type.mime, bytes.length,
      num(meta.width) && Math.round(meta.width!), num(meta.height) && Math.round(meta.height!), num(meta.duration)]);
  return { id: row.id as string, url: `/uploads/${stored}`, kind: type.kind };
}

// every place that can point at a file: any host's quizzes and bank (public quizzes get copied), saved versions, games in progress and homework links
const USED = `(select count(*) from quizzes where cover_url=u.url)
  + (select count(*) from questions where image_url=u.url or video_url=u.url)
  + (select count(*) from answer_options where image_url=u.url)
  + (select count(*) from quiz_versions where position(u.url in data::text) > 0)
  + (select count(*) from game_sessions where phase not in ('finished','cancelled') and position(u.url in snapshot::text) > 0)
  + (select count(*) from homework where position(u.url in snapshot::text) > 0)`;

export const listMedia = (ownerId: string) =>
  q<Asset>(`select m.id,m.name,u.url,m.kind,m.size,m.width,m.height,m.duration, (${USED})::int as used
    from media_assets m, lateral (select '/uploads/' || m.file as url) u where m.owner_id=$1 order by m.created_at desc`, [ownerId]);

export async function deleteMedia(ownerId: string, id: string) {
  const asset = (await listMedia(ownerId)).find((m) => m.id === id);
  if (!asset) throw new MediaError("File not found", 404);
  if (asset.used) throw new MediaError("This file is in use (by a quiz, the bank, version history, a live game or a homework link)", 409);
  await q(`delete from media_assets where id=$1 and owner_id=$2`, [id, ownerId]);
  await removeFile(asset.url.slice("/uploads/".length));
}

/** First uploaded file a quiz points at that doesn't exist. */
export async function missingMedia(quiz: Quiz): Promise<string | null> {
  const urls = [quiz.coverUrl, ...quiz.questions.flatMap((x) => [x.imageUrl, x.videoUrl, ...x.options.map((o) => o.imageUrl ?? "")])];
  for (const url of new Set(urls))
    if (url?.startsWith("/uploads/") && !(await getFile(url.slice(9)))) {
      const n = quiz.questions.findIndex((x) => [x.imageUrl, x.videoUrl, ...x.options.map((o) => o.imageUrl)].includes(url));
      return n < 0 ? "The cover image file is missing" : `Question ${n + 1}: a media file is missing`;
    }
  return null;
}
