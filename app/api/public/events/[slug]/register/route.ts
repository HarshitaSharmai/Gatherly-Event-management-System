import { api, json } from "@/lib/http";
import { registerParticipant } from "@/lib/registration";
import { publicRegistrationSchema } from "@/lib/validators";
import { sendRegistrationEmail } from "@/lib/mailer";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export const POST = api<{ params: { slug: string } }>(async (req, { params }) => {
  rateLimit(`register-event:${clientIp(req)}`, 20);
  const body = publicRegistrationSchema.parse(await req.json());
  const { registration, event } = await registerParticipant(params.slug, body);

  // Email is best-effort: sendRegistrationEmail never throws.
  await sendRegistrationEmail({
    to: registration.participantEmail,
    name: registration.participantName,
    registrationCode: registration.registrationCode,
    ticketName: registration.ticketCategory.name,
    event,
  });

  return json({ ok: true, registrationCode: registration.registrationCode }, 201);
});
