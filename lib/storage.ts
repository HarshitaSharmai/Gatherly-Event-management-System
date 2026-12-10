// File-storage abstraction: Cloudinary when CLOUDINARY_URL is set, otherwise /public/uploads.
// Callers only use saveUpload(); the content type is sniffed from magic bytes, never trusted.
import { createHash, randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { HttpError } from "./http";

const MAX_BYTES = 5 * 1024 * 1024;

function sniff(b: Buffer): { ext: string; isDoc: boolean } | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return { ext: "png", isDoc: false };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", isDoc: false };
  if (b.toString("ascii", 0, 4) === "GIF8") return { ext: "gif", isDoc: false };
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return { ext: "webp", isDoc: false };
  if (b.toString("ascii", 0, 4) === "%PDF") return { ext: "pdf", isDoc: true };
  return null;
}

export async function saveUpload(file: File, opts: { folder: string; allowDocs?: boolean }): Promise<string> {
  if (file.size === 0) throw new HttpError(400, "The uploaded file is empty.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "File is too large. The maximum size is 5 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind || (kind.isDoc && !opts.allowDocs)) {
    throw new HttpError(415, opts.allowDocs ? "Upload a PNG, JPG, WebP, GIF or PDF file." : "Upload a PNG, JPG, WebP or GIF image.");
  }

  const cloud = process.env.CLOUDINARY_URL;
  if (cloud) return uploadToCloudinary(cloud, buf, kind.ext, opts.folder);

  const name = `${randomUUID()}.${kind.ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  return `/uploads/${name}`;
}

async function uploadToCloudinary(url: string, buf: Buffer, ext: string, folder: string) {
  const u = new URL(url); // cloudinary://<key>:<secret>@<cloud>
  const apiKey = decodeURIComponent(u.username);
  const apiSecret = decodeURIComponent(u.password);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const fullFolder = `events/${folder}`;
  // Signature = sha1 of alphabetically-sorted params + secret.
  const signature = createHash("sha1").update(`folder=${fullFolder}&timestamp=${timestamp}${apiSecret}`).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)]), `upload.${ext}`);
  form.append("api_key", apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", fullFolder);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${u.hostname}/auto/upload`, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    console.error("[storage] cloudinary error", data);
    throw new HttpError(502, "Image storage is unavailable right now. Please try again.");
  }
  return data.secure_url as string;
}
