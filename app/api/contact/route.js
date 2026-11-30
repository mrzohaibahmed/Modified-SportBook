import { NextResponse } from "next/server";
import { z } from "zod";
import { sendContactMessageEmail } from "@/lib/email";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().trim().email("Please enter a valid email address."),
  subject: z.string().trim().min(1, "Subject is required").max(200),
  category: z.string().trim().max(100).optional().default(""),
  message: z.string().trim().min(1, "Message is required").max(5000),
});

export async function POST(request) {
  try {
    const { allowed, retryAfterSeconds } = await checkRateLimit(request, "contact", {
      limit: 5,
      windowMs: 10 * 60 * 1000, // 5 messages per 10 minutes per IP
    });
    if (!allowed) return rateLimitResponse(retryAfterSeconds);

    const body = await request.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }
    const { name, email, subject, category, message } = parsed.data;

    const sent = await sendContactMessageEmail({
      name,
      email,
      subject,
      category,
      message,
    });

    if (!sent) {
      return NextResponse.json(
        { success: false, message: "Unable to send message right now. Please try again later." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: "Message sent successfully." }, { status: 200 });
  } catch (error) {
    console.error("❌ Error sending contact email:", error);
    return NextResponse.json(
      { success: false, message: "Failed to send message." },
      { status: 500 }
    );
  }
}
