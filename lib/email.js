import nodemailer from "nodemailer";

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER,
  SMTP_PASS,
  SMTP_FROM_EMAIL,
} = process.env;

let transporter;

function getTransporter() {
  if (transporter) return transporter;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM_EMAIL) {
    console.warn("SMTP configuration is incomplete. Emails will not be sent.");
    return null;
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  return transporter;
}

export async function sendBookingConfirmationEmail({ to, subject, text, html }) {
  const tx = getTransporter();
  if (!tx) return;

  try {
    await tx.sendMail({
      from: SMTP_FROM_EMAIL,
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    console.error("❌ Failed to send booking confirmation email:", error);
  }
}

export async function sendBookingCancellationEmail({ to, subject, text, html }) {
  const tx = getTransporter();
  if (!tx) return;

  try {
    await tx.sendMail({
      from: SMTP_FROM_EMAIL,
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    console.error("❌ Failed to send cancellation email:", error);
  }
}

