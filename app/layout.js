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
import { ThemeProvider } from "@/components/theme-provider";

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

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1013" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`font-sans ${GeistSans.variable} ${GeistMono.variable}`}>
        <ThemeProvider>
          <Suspense fallback={<div className="min-h-screen bg-background" aria-busy="true" />}>
            <AuthProvider>
              {children}
              <Chatbot />
            </AuthProvider>
          </Suspense>

          <Toaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
