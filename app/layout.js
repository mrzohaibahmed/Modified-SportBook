import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { AuthProvider } from "../contexts/auth-context";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Chatbot } from "@/components/chatbot/chatbot";

export const metadata = {
  title: "SportBook - Indoor Sports Booking System",
  description:
    "Book indoor sports facilities online. Cricket, Football, Tennis, Badminton, and more.",
  generator: "v0.app",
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
