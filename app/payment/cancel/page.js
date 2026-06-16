"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 bg-muted-gray pt-24 pb-8 sm:pt-[6.25rem] sm:pb-8">
        <div className="container mx-auto px-4">
          <Card className="max-w-xl mx-auto">
            <CardHeader>
              <CardTitle className="text-navy">Payment Cancelled</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600">
                Your payment was cancelled. No booking has been created.
              </p>
              <div className="flex gap-4">
                <Button
                  className="bg-orange hover:bg-orange/90 text-white flex-1"
                  onClick={goBackToBooking}
                >
                  Go Back to Booking
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => router.push("/grounds")}
                >
                  Browse Other Grounds
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}

