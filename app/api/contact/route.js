import { NextResponse } from "next/server";
import { sendContactMessageEmail } from "@/lib/email";

export async function POST(request) {
  try {
    const body = await request.json();
    const name = body?.name?.trim();
    const email = body?.email?.trim();
    const subject = body?.subject?.trim();
    const category = body?.category?.trim() || "";
    const message = body?.message?.trim();

    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { success: false, message: "Name, email, subject and message are required." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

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
