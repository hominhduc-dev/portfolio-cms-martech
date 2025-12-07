import nodemailer from "nodemailer";
import { env, isEmailConfigured } from "./env";

const transporter = isEmailConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: false,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    })
  : null;

export async function sendContactEmail(input: { name: string; email: string; message: string }) {
  if (!transporter) {
    return { sent: false, reason: "Email not configured" };
  }

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: env.EMAIL_TO,
    subject: `New contact message from ${input.name}`,
    text: `From: ${input.name} <${input.email}>\n\n${input.message}`,
  });

  return { sent: true };
}
