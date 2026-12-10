import { api, json, HttpError } from "@/lib/http";
import { requireOrg } from "@/lib/auth";
import { saveUpload } from "@/lib/storage";

export const runtime = "nodejs";

// Authenticated uploads for organisers (banners, logos, speaker photos, sponsor logos…)
export const POST = api(async (req) => {
  const org = await requireOrg();
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file received.");
  return json({ url: await saveUpload(file, { folder: org.id }) });
});
