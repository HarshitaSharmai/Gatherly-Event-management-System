// Seeds: 1 admin, 1 demo organization, 1 published event (3 ticket categories, 14 registrations).
// Safe to re-run: the demo event is rebuilt each time.
import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_FORM_FIELDS, type FormField } from "../lib/form-schema";
import { newSection, type LandingConfig, type Section } from "../lib/landing";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const orgPassword = process.env.SEED_ORG_PASSWORD;
  if (!adminPassword || !orgPassword) {
    throw new Error("Set SEED_ADMIN_PASSWORD and SEED_ORG_PASSWORD before running the seed.");
  }

  const adminHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: "admin@platform.com" },
    update: { passwordHash: adminHash, isActive: true, role: "ADMIN" },
    create: { name: "Platform Admin", email: "admin@platform.com", phone: "+911234567890", passwordHash: adminHash, role: "ADMIN" },
  });

  const orgHash = await bcrypt.hash(orgPassword, 12);
  const org = await prisma.user.upsert({
    where: { email: "test@org.com" },
    update: { passwordHash: orgHash, isActive: true },
    create: {
      name: "Demo Tech Society", email: "test@org.com", phone: "+919876543210", passwordHash: orgHash, role: "ORG",
      description: "A student-run society hosting hackathons, talks and workshops.",
    },
  });

  await prisma.event.deleteMany({ where: { slug: "techfest-2027" } });

  const formFields: FormField[] = [
    ...DEFAULT_FORM_FIELDS,
    { id: "college", type: "short_text", label: "College / University", required: true, max: 120 },
    { id: "year", type: "dropdown", label: "Year of study", required: false, options: ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate", "Other"] },
    { id: "interests", type: "checkbox", label: "Tracks you're interested in", required: false, options: ["AI / ML", "Web", "Cloud", "Security"] },
  ];

  const sec = (type: Section["type"], fn: (s: Section) => void) => { const s = newSection(type); fn(s); return s; };
  const landingConfig: LandingConfig = {
    templateId: "modern", themeColor: "#0f766e", background: "light", fontFamily: "sans",
    heroHeading: "TechFest 2027", heroSubheading: "Two days of talks, workshops and a 24-hour hackathon.",
    sections: [
      sec("about", (s) => { if (s.type === "about") { s.content.body = "TechFest is the flagship annual tech event of Demo Tech Society.\n\nJoin engineers, founders and students for hands-on workshops, keynote talks and a 24-hour hackathon."; s.content.highlights = ["12+ expert-led workshops", "24-hour hackathon with prizes", "Career fair with 20 companies", "Free lunch and swag for all attendees"]; } }),
      sec("schedule", (s) => { if (s.type === "schedule") s.content.items = [
        { id: "sc1", time: "09:30 AM", title: "Registration & breakfast", description: "Collect your pass at the main desk" },
        { id: "sc2", time: "10:30 AM", title: "Opening keynote", description: "The future of developer tools" },
        { id: "sc3", time: "01:00 PM", title: "Lunch & networking", description: "" },
        { id: "sc4", time: "02:00 PM", title: "Hackathon kickoff", description: "Teams of up to four" }]; }),
      sec("speakers", (s) => { if (s.type === "speakers") s.content.items = [
        { id: "sp1", name: "Asha Verma", role: "Staff Engineer, CloudCo", bio: "Builds distributed systems for a living.", photoUrl: "" },
        { id: "sp2", name: "Rohan Mehta", role: "Founder, DevLoop", bio: "Two-time founder and open-source maintainer.", photoUrl: "" }]; }),
      sec("sponsors", (s) => { if (s.type === "sponsors") s.content.items = [
        { id: "so1", tier: "Gold", name: "CloudCo", logoUrl: "" }, { id: "so2", tier: "Silver", name: "DevLoop", logoUrl: "" }]; }),
      sec("venue", (s) => { if (s.type === "venue") { s.content.address = "Main Auditorium, Demo Institute of Technology, Ambala, Haryana"; s.content.notes = "Free parking available at Gate 2. Nearest railway station: Ambala Cantt (6 km)."; } }),
      sec("faqs", (s) => { if (s.type === "faqs") s.content.items = [
        { id: "q1", question: "Is the event really free?", answer: "Yes. Registration is free; seats are limited so please register early." },
        { id: "q2", question: "Do I need to bring a laptop?", answer: "Bring one for workshops and the hackathon." }]; }),
      sec("contact", (s) => { if (s.type === "contact") { s.content.email = "hello@demo-tech-society.example"; s.content.phone = "+91 98765 43210"; } }),
    ],
  };

  const date = new Date(Date.UTC(new Date().getUTCFullYear() + 1, 2, 15)); // 15 March next year
  const event = await prisma.event.create({
    data: {
      orgId: org.id, slug: "techfest-2027", title: "TechFest 2027", category: "Fest",
      description: "A two-day celebration of technology: keynotes, hands-on workshops and a 24-hour hackathon.",
      date, startTime: "09:30", endTime: "18:00", mode: "OFFLINE",
      venue: "Main Auditorium, Demo Institute of Technology, Ambala, Haryana",
      organizerName: "Demo Tech Society", contactEmail: "test@org.com", contactPhone: "+919876543210",
      status: "PUBLISHED", maxCapacity: 150, landingConfig: landingConfig as unknown as Prisma.InputJsonObject,
      formFields: formFields as unknown as Prisma.InputJsonArray, galleryUrls: [],
      ticketCategories: { create: [
        { name: "General", description: "Open to everyone", capacity: 100, sortOrder: 0 },
        { name: "Student Pass", description: "Valid college ID required at entry", capacity: 50, sortOrder: 1 },
        { name: "VIP", description: "Front-row seating and lunch with speakers", capacity: 20, sortOrder: 2 },
      ] },
    },
    include: { ticketCategories: true },
  });

  const names = ["Aarav Sharma", "Diya Patel", "Kabir Singh", "Meera Nair", "Ishaan Gupta", "Ananya Rao", "Vihaan Kumar", "Saanvi Joshi", "Arjun Reddy", "Navya Iyer", "Reyansh Das", "Kiara Malhotra", "Advait Bose", "Myra Kapoor"];
  const counts: Record<string, number> = {};
  for (let i = 0; i < names.length; i++) {
    const cat = event.ticketCategories[i % 3];
    counts[cat.id] = (counts[cat.id] ?? 0) + 1;
    const email = `${names[i].split(" ")[0].toLowerCase()}${i}@example.com`;
    await prisma.registration.create({
      data: {
        registrationCode: `REG-${new Date().getUTCFullYear()}-SEED${String(i).padStart(2, "0")}`,
        eventId: event.id, ticketCategoryId: cat.id,
        participantName: names[i], participantEmail: email, participantPhone: `+9198${String(10000000 + i * 1111).slice(0, 8)}`,
        responses: { full_name: names[i], email, phone: `+9198${String(10000000 + i * 1111).slice(0, 8)}`, college: i % 2 ? "DIT Ambala" : "Panjab University", year: ["1st year", "2nd year", "3rd year", "4th year"][i % 4], interests: i % 2 ? ["AI / ML", "Web"] : ["Security"] },
        createdAt: new Date(Date.now() - (names.length - i) * 86_400_000 * 0.6),
      },
    });
  }
  for (const [id, n] of Object.entries(counts)) await prisma.ticketCategory.update({ where: { id }, data: { registeredCount: n } });

  console.log("Seeded.\n  Admin: admin@platform.com\n  Org:   test@org.com\n  Event: /event/techfest-2027");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
