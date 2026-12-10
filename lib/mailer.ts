// Confirmation email via Nodemailer. Works with any SMTP provider (Gmail, Mailtrap, Resend SMTP…).
// If SMTP_HOST is empty we create a throw-away Ethereal inbox and print the preview URL.
// sendRegistrationEmail NEVER throws: a mail failure must not fail a registration.
import nodemailer, { type Transporter } from "nodemailer";
import { qrBuffer } from "./qr";
import { appUrl, formatDate, formatTime } from "./utils";

let cached: Promise<Transporter> | null = null;

function getTransporter(): Promise<Transporter> {
  if (cached) return cached;
  cached = (async () => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (SMTP_HOST) {
      const port = Number(SMTP_PORT || 587);
      return nodemailer.createTransport({
        host: SMTP_HOST, port, secure: port === 465,
        auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      });
    }
    const acct = await nodemailer.createTestAccount(); // Ethereal sandbox
    console.log("[mail] SMTP_HOST not set — using Ethereal sandbox account", acct.user);
    return nodemailer.createTransport({
      host: acct.smtp.host, port: acct.smtp.port, secure: acct.smtp.secure, auth: { user: acct.user, pass: acct.pass },
    });
  })().catch((e) => { cached = null; throw e; });
  return cached;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type RegistrationEmailInput = {
  to: string; name: string; registrationCode: string; ticketName: string;
  event: { title: string; slug: string; date: Date; startTime: string; endTime: string; venue: string; mode: "ONLINE" | "OFFLINE" };
};

export async function sendRegistrationEmail(i: RegistrationEmailInput): Promise<void> {
  try {
    const transporter = await getTransporter();
    const qr = await qrBuffer(i.registrationCode, 220);
    const link = `${appUrl()}/event/${i.event.slug}/confirmation/${i.registrationCode}`;
    const when = `${formatDate(i.event.date)} · ${formatTime(i.event.startTime)} – ${formatTime(i.event.endTime)}`;
    const where = i.event.mode === "ONLINE" ? `Online — ${i.event.venue}` : i.event.venue;

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || "Events <no-reply@example.com>",
      to: i.to,
      subject: `You're registered: ${i.event.title} (${i.registrationCode})`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#161a22">
        <h2 style="margin-bottom:4px">You're in, ${esc(i.name)}.</h2>
        <p style="margin-top:0;color:#555">Your registration for <b>${esc(i.event.title)}</b> is confirmed.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr><td style="padding:6px 0;color:#777">Registration ID</td><td><b>${esc(i.registrationCode)}</b></td></tr>
          <tr><td style="padding:6px 0;color:#777">Ticket</td><td>${esc(i.ticketName)}</td></tr>
          <tr><td style="padding:6px 0;color:#777">When</td><td>${esc(when)}</td></tr>
          <tr><td style="padding:6px 0;color:#777">Where</td><td>${esc(where)}</td></tr>
        </table>
        <p style="text-align:center"><img src="cid:ticket-qr" width="180" height="180" alt="Ticket QR code"/></p>
        <p style="text-align:center"><a href="${link}">View or print your ticket</a></p>
      </div>`,
      text: `Registered for ${i.event.title}\nRegistration ID: ${i.registrationCode}\nTicket: ${i.ticketName}\nWhen: ${when}\nWhere: ${where}\nTicket: ${link}`,
      attachments: [{ filename: "ticket-qr.png", content: qr, cid: "ticket-qr" }],
    });
    const preview = nodemailer.getTestMessageUrl(info);
    if (preview) console.log(`[mail] Preview URL: ${preview}`);
  } catch (e) {
    console.error("[mail] failed to send confirmation email (registration was still saved):", e);
  }
}
