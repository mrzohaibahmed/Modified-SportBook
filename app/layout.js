import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { AuthProvider } from "../contexts/auth-context";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Chatbot } from "@/components/chatbot/chatbot";
import { getAppUrl } from "@/lib/app-url";

export const metadata = {
  metadataBase: new URL(getAppUrl()),
  title: {
    default: "SportBook – Book indoor sports grounds in Lahore",
    template: "%s | SportBook",
  },
  description:
    "Find and book indoor cricket, futsal, badminton, tennis and other sports grounds in Lahore. See live availability and pay online.",
  applicationName: "SportBook",
  icons: { icon: "/brand/logo.png", apple: "/brand/logo.png" },
  openGraph: {
    type: "website",
    siteName: "SportBook",
    title: "SportBook – Book indoor sports grounds in Lahore",
    description: "Find and book indoor sports grounds in Lahore. See live availability and pay online.",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`font-sans ${GeistSans.variable} ${GeistMono.variable}`}>
        <Suspense fallback={<div className="flex items-center justify-center h-screen text-gray-600">Loading...</div>}>
          <AuthProvider>
            {children}
            <Chatbot />
          </AuthProvider>
        </Suspense>

        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
