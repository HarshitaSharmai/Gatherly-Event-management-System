import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { createSession } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export const POST = api(async (req) => {
  rateLimit(`login:${clientIp(req)}`, 15);
  const { email, password } = loginSchema.parse(await req.json());
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "Incorrect email or password.");
  // Only reveal deactivation after the password was proven correct.
  if (!user.isActive) throw new HttpError(403, "This account has been deactivated. Contact the platform administrator.");
  await createSession(user);
  return json({ ok: true, redirectTo: user.role === "ADMIN" ? "/admin" : "/dashboard" });
});
