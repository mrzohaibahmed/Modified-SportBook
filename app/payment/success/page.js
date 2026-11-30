"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleAlert } from "lucide-react";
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
      <div className="flex min-h-screen flex-col">
        <Header user={user} onLogout={logout} />
        <main id="main" className="container flex-1 py-12 sm:py-16" aria-busy="true">
          <div className="mx-auto max-w-xl">
            <Skeleton className="mx-auto size-20 rounded-full" />
            <p className="mt-6 text-center text-lg font-semibold text-foreground" role="status">
              Confirming your payment…
            </p>
            <p className="mt-1 text-center text-sm text-muted-foreground">This only takes a moment.</p>
            <Skeleton className="mt-8 h-72 rounded-3xl" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header user={user} onLogout={logout} />
        <main id="main" className="container flex flex-1 items-center justify-center py-16">
          <div className="w-full max-w-md rounded-3xl bg-card p-8 text-center shadow-lift">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-accent">
              <CircleAlert className="size-7 text-orange" aria-hidden />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">Payment received</h1>
            <p className="mt-2 text-muted-foreground" role="alert">
              {error ||
                "We received your payment but could not load the booking details. Please check your dashboard for the latest status."}
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button className="sm:flex-1" onClick={() => setRetryNonce((n) => n + 1)}>
                Try again
              </Button>
              <Button variant="secondary" className="sm:flex-1" onClick={() => router.push("/player-dashboard?tab=bookings")}>
                Go to my bookings
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 bg-background pb-16 pt-10 sm:pt-16">
        <div className="container">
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

