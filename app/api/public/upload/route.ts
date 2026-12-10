import { api, json, HttpError } from "@/lib/http";
import { saveUpload } from "@/lib/storage";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Anonymous uploads for "file" fields on public registration forms. Images + PDF only, 5 MB, rate-limited.
export const POST = api(async (req) => {
  rateLimit(`upload:${clientIp(req)}`, 10);
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file received.");
  return json({ url: await saveUpload(file, { folder: "registrations", allowDocs: true }) });
});
