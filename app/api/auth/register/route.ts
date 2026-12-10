import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { createSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { saveUpload } from "@/lib/storage";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Multipart form: name, email, phone, password, description, logo (file, optional)
export const POST = api(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 10);
  const form = await req.formData();
  const data = registerSchema.parse({
    name: form.get("name"), email: form.get("email"), phone: form.get("phone"),
    password: form.get("password"), description: form.get("description") ?? "",
  });

  if (await prisma.user.findUnique({ where: { email: data.email } }))
    throw new HttpError(409, "An account with this email already exists.", { email: "This email is already registered" });

  const logo = form.get("logo");
  const logoUrl = logo instanceof File && logo.size > 0 ? await saveUpload(logo, { folder: "logos" }) : null;

  const user = await prisma.user.create({
    data: {
      name: data.name, email: data.email, phone: data.phone, description: data.description || null,
      logoUrl, role: "ORG", passwordHash: await bcrypt.hash(data.password, 12),
    },
  });
  await createSession(user);
  return json({ ok: true, redirectTo: "/dashboard" }, 201);
});
