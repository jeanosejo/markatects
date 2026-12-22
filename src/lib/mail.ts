import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; text: string };

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * Sends via SMTP when SMTP_HOST is set; otherwise prints to the server console
 * so the flows can be developed without a mail server.
 * Never throws: a mail outage must not break approving an application.
 */
export async function sendMail({ to, subject, text }: Mail) {
  try {
    if (!process.env.SMTP_HOST) {
      console.log(`\n[mail:dev] to=${to}\nsubject=${subject}\n${text}\n`);
      return true;
    }
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM,
      to,
      subject,
      text,
      html: `<div style="font-family:sans-serif;max-width:560px;white-space:pre-line">${esc(text)}</div>`,
    });
    return true;
  } catch (e) {
    console.error("[mail] send failed", e);
    return false;
  }
}
