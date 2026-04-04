"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, logout } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (!sessionId) {
      setError("Missing payment session. Please try your booking again.");
      setIsLoading(false);
      return;
    }

    const confirmPayment = async () => {
      try {
        const res = await fetch("/api/stripe/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });

        if (!res.ok) {
          const text = await res.text();
          console.error("Failed to confirm payment", text);
          setError("We received your payment but could not finalize the booking automatically. Please contact support or check your dashboard.");
          return;
        }

        const data = await res.json();
        const b = data.booking;
        if (b) setBooking(b);
      } catch (error) {
        console.error("Error confirming payment:", error);
        setError("An unexpected error occurred while finalizing your booking.");
      } finally {
        setIsLoading(false);
      }
    };

    confirmPayment();
  }, [searchParams, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header user={user} onLogout={logout} />
        <main className="flex-1 flex items-center justify-center pt-16 sm:pt-[4.25rem]">
          <div className="text-center text-gray-600">Finalizing your booking...</div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header user={user} onLogout={logout} />
        <main className="flex-1 flex items-center justify-center bg-muted-gray">
          <div className="container mx-auto px-4 max-w-xl text-center space-y-4">
            <h1 className="text-2xl font-bold text-navy">Payment Received</h1>
            <p className="text-gray-600">
              {error ||
                "We received your payment but could not load the booking details. Please check your dashboard for the latest status."}
            </p>
            <div className="flex gap-4 justify-center">
              <button
                className="px-4 py-2 rounded-md bg-orange text-white hover:bg-orange/90"
                onClick={() => router.push("/player-dashboard")}
              >
                Go to My Bookings
              </button>
              <button
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-white"
                onClick={() => router.push("/")}
              >
                Go to Home
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 bg-muted-gray pt-24 pb-8 sm:pt-[6.25rem] sm:pb-8">
        <div className="container mx-auto px-4">
          <BookingConfirmation
            bookingId={booking._id}
            groundName={booking.groundName}
            groundImage={booking.groundImage}
            groundLatitude={booking.groundLatitude}
            groundLongitude={booking.groundLongitude}
            selectedDate={booking.date}
            selectedSlots={booking.slots.map((slot, index) => `${index}-${slot.court}`)}
            timeSlots={booking.slots.map((slot, index) => ({
              id: `${index}`,
              startTime: slot.startTime,
              endTime: slot.endTime,
            }))}
            courts={[
              ...new Set((booking.slots || []).map((s) => s.court)),
            ].map((id) => ({ id, name: `Court ${id}` }))}
            totalPrice={booking.totalPrice}
            playerName={user?.name || ""}
            playerEmail={user?.email || ""}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}

