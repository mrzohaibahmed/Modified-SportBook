import nodemailer from "nodemailer";
import { escapeHtml } from "@/lib/email-templates";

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

// Collapse line breaks so a user-supplied value can't start a new email
// header when used in a subject line.
function singleLine(value) {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

export async function sendContactMessageEmail({ name, email, subject, category, message }) {
  const tx = getTransporter();
  if (!tx) return false;

  const contactSubject = `[Contact Form] ${singleLine(subject)}`;
  const categoryLabel = category || "Not specified";
  // Everything below comes straight from an anonymous web form -- escape it
  // so nobody can inject links, images or fake content into the support
  // inbox's HTML view.
  const safe = {
    name: escapeHtml(name),
    email: escapeHtml(email),
    category: escapeHtml(categoryLabel),
    subject: escapeHtml(subject),
    message: escapeHtml(message),
  };
  const text = [
    "New contact form submission",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Category: ${categoryLabel}`,
    `Subject: ${subject}`,
    "",
    "Message:",
    message,
  ].join("\n");
  const html = `
    <h2>New Contact Form Submission</h2>
    <p><strong>Name:</strong> ${safe.name}</p>
    <p><strong>Email:</strong> ${safe.email}</p>
    <p><strong>Category:</strong> ${safe.category}</p>
    <p><strong>Subject:</strong> ${safe.subject}</p>
    <p><strong>Message:</strong></p>
    <p style="white-space: pre-wrap;">${safe.message}</p>
  `;

  try {
    await tx.sendMail({
      from: SMTP_FROM_EMAIL,
      to: SMTP_FROM_EMAIL,
      replyTo: email,
      subject: contactSubject,
      text,
      html,
    });
    return true;
  } catch (error) {
    console.error("❌ Failed to send contact form email:", error);
    return false;
  }
}

