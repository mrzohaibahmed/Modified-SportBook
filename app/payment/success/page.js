"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";
import { authFetch } from "@/lib/api-client";

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, logout } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (!sessionId) {
      setError("Missing payment session. Please try your booking again.");
      setIsLoading(false);
      return;
    }

    const confirmPayment = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Retry a few times to handle eventual consistency (Stripe webhook lag, DB latency, etc.)
        const maxAttempts = 5;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const res = await authFetch("/api/stripe/confirm", {
            method: "POST",
            body: JSON.stringify({ sessionId }),
            cache: "no-store",
          });

          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            const b = data.booking;
            if (b) {
              setBooking(b);
              return;
            }
          } else {
            const data = await res.json().catch(() => ({}));
            // 4xx = a definite answer (e.g. the slot was taken and the
            // payment was refunded) -- retrying won't change it.
            if (res.status >= 400 && res.status < 500) {
              setError(
                data.message ||
                  "We couldn't complete this booking. Please check your dashboard or contact support."
              );
              return;
            }
            console.error(`Failed to confirm payment (attempt ${attempt})`, data);
          }

          // Backoff before retrying
          if (attempt < maxAttempts) {
            const delayMs = Math.min(1500 * attempt, 5000);
            await new Promise((r) => setTimeout(r, delayMs));
          }
        }

        setError(
          "We received your payment but could not finalize the booking automatically yet. Please try again in a moment."
        );
      } catch (error) {
        console.error("Error confirming payment:", error);
        setError("An unexpected error occurred while finalizing your booking.");
      } finally {
        setIsLoading(false);
      }
    };

    confirmPayment();
  }, [searchParams, router, retryNonce]);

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
                onClick={() => setRetryNonce((n) => n + 1)}
              >
                Try Again
              </button>
              <button
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-white"
                onClick={() => router.push("/player-dashboard")}
              >
                Go to My Bookings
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

