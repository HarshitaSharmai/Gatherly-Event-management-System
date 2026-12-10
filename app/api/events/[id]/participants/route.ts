import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { api, json } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { participantWhere } from "@/lib/participants";
import { parseFormFields } from "@/lib/form-schema";
import { toCsv } from "@/lib/csv";
import { slugify } from "@/lib/utils";

const PAGE_SIZE = 15;

// GET ?q=&ticket=&from=&to=&page=      -> JSON page of participants
// GET ?format=csv&(same filters)       -> CSV download of ALL matching participants
export const GET = api<{ params: { id: string } }>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const sp = new URL(req.url).searchParams;
  const where = participantWhere(event.id, {
    q: sp.get("q") ?? undefined, ticket: sp.get("ticket") ?? undefined,
    from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined,
  });

  if (sp.get("format") === "csv") {
    const fields = parseFormFields(event.formFields);
    const extra = fields.filter((f) => !["full_name", "email", "phone"].includes(f.id));
    const rows = await prisma.registration.findMany({ where, orderBy: { createdAt: "asc" }, include: { ticketCategory: { select: { name: true } } } });
    const header = ["Registration ID", "Name", "Email", "Phone", "Ticket category", "Registered at (UTC)", ...extra.map((f) => f.label)];
    const body = rows.map((r) => {
      const resp = (r.responses ?? {}) as Record<string, unknown>;
      return [
        r.registrationCode, r.participantName, r.participantEmail, r.participantPhone, r.ticketCategory.name,
        r.createdAt.toISOString(),
        ...extra.map((f) => (Array.isArray(resp[f.id]) ? (resp[f.id] as string[]).join("; ") : (resp[f.id] as string | number | undefined) ?? "")),
      ];
    });
    return new NextResponse(toCsv([header, ...body]), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slugify(event.title) || "event"}-participants.csv"`,
      },
    });
  }

  const page = Math.max(1, Number(sp.get("page")) || 1);
  const [total, items] = await Promise.all([
    prisma.registration.count({ where }),
    prisma.registration.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { ticketCategory: { select: { name: true } } },
    }),
  ]);
  return json({ items, total, page, pageSize: PAGE_SIZE });
});
