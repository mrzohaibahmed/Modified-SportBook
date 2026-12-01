"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { CircleX } from "lucide-react";

export default function PaymentCancelPage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const goBackToBooking = () => {
    try {
      const sessionKey = user?.uid ? `sportsbook:bookingSession:${user.uid}` : null;
      const raw = sessionKey ? localStorage.getItem(sessionKey) : null;
      const parsed = raw ? JSON.parse(raw) : null;
      const groundId = parsed?.groundId ? String(parsed.groundId) : "";
      const date = parsed?.selectedDate ? String(parsed.selectedDate) : "";
      const reservationGroupId = parsed?.reservationGroupId ? String(parsed.reservationGroupId) : "";
      if (groundId && date && reservationGroupId) {
        router.push(
          `/booking/${encodeURIComponent(groundId)}?reservationGroupId=${encodeURIComponent(
            reservationGroupId
          )}&date=${encodeURIComponent(date)}&step=form`
        );
        return;
      }
    } catch {
      // ignore
    }
    router.push("/grounds");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onLogout={logout} />
      <main id="main" className="app-container flex flex-1 items-center justify-center py-16">
        <div className="w-full max-w-md rounded-3xl bg-card p-8 text-center shadow-lift">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-secondary">
            <CircleX className="size-7 text-muted-foreground" aria-hidden />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">Payment cancelled</h1>
          <p className="mt-2 text-muted-foreground">Your payment was cancelled. No booking has been created.</p>
          <div className="mt-6 flex flex-col gap-2">
            <Button size="lg" onClick={goBackToBooking}>
              Go back to booking
            </Button>
            <Button size="lg" variant="secondary" onClick={() => router.push("/grounds")}>
              Browse other grounds
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
