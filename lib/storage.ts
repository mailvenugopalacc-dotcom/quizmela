import { createReadStream } from "node:fs";
import { mkdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Where uploaded media lives: an S3-compatible bucket when S3_BUCKET is set, otherwise a local folder.
 * Files are always served from /uploads/<name>, so switching storage doesn't change saved links.
 */
export type Stored = { size: number; open: (range?: { start: number; end: number }) => Promise<Readable> };

const dir = () => process.env.UPLOAD_DIR ?? "./uploads";
let client: S3Client | undefined;
const s3 = () => (client ??= new S3Client({
  region: process.env.S3_REGION ?? "us-east-1",
  ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true } : {}),
}));
const bucket = () => process.env.S3_BUCKET;

export async function putFile(name: string, bytes: Uint8Array, mime: string) {
  if (bucket()) return void (await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: name, Body: bytes, ContentType: mime })));
  await mkdir(dir(), { recursive: true });
  await writeFile(path.join(dir(), name), bytes);
}

export async function getFile(name: string): Promise<Stored | null> {
  try {
    if (bucket()) {
      const head = await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: name }));
      return {
        size: head.ContentLength!,
        open: async (r) => (await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: name, Range: r && `bytes=${r.start}-${r.end}` }))).Body as Readable,
      };
    }
    const file = path.join(dir(), name);
    const info = await stat(file);
    return info.isFile() ? { size: info.size, open: async (r) => createReadStream(file, r) } : null;
  } catch {
    return null;
  }
}

export async function removeFile(name: string) {
  if (bucket()) return void (await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: name })));
  await unlink(path.join(dir(), name)).catch(() => {});
}
