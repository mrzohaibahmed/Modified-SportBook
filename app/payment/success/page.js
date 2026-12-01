"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleAlert, LogIn } from "lucide-react";
import { authFetch, getAuthToken } from "@/lib/api-client";
import {
  MISSING_SESSION_MESSAGE,
  confirmCheckoutSession,
  getConfirmGate,
} from "@/lib/payment-success";

function PageShell({ user, logout, children, mainClassName }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onLogout={logout} />
      <main id="main" className={mainClassName}>
        {children}
      </main>
      <Footer />
    </div>
  );
}

function StatusCard({ icon: Icon, title, message, role = "alert", children }) {
  return (
    <div className="w-full max-w-md rounded-3xl bg-card p-8 text-center shadow-lift">
      <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-accent">
        <Icon className="size-7 text-orange" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      <p className="mt-2 text-muted-foreground" role={role}>
        {message}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">{children}</div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, logout, isLoading: authLoading } = useAuth();
  const sessionId = searchParams.get("session_id");

  // "pending" until the confirm request starts, then "confirming" → "done" | "error"
  const [status, setStatus] = useState("pending");
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);

  // Don't call the confirm endpoint until Firebase has restored the session
  // after the Stripe redirect and there is a signed-in user.
  const gate = getConfirmGate({ sessionId, authLoading, user });
  const uid = user?.uid;

  useEffect(() => {
    if (gate !== "ready") return;
    let cancelled = false;

    setStatus("confirming");
    setError(null);
    confirmCheckoutSession({
      sessionId,
      getToken: getAuthToken,
      request: authFetch,
      isCancelled: () => cancelled,
    }).then((result) => {
      if (cancelled || result.cancelled) return;
      if (result.booking) {
        setBooking(result.booking);
        setStatus("done");
      } else {
        setError(result.error);
        setStatus("error");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [gate, sessionId, uid, retryNonce]);

  const retry = () => {
    setStatus("pending");
    setRetryNonce((n) => n + 1);
  };

  if (gate === "waiting-auth" || (gate === "ready" && (status === "pending" || status === "confirming"))) {
    return (
      <PageShell user={user} logout={logout} mainClassName="app-container flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-xl" aria-busy="true">
          <Skeleton className="mx-auto size-20 rounded-full" />
          <p className="mt-6 text-center text-lg font-semibold text-foreground" role="status">
            {gate === "waiting-auth" ? "Checking your sign-in…" : "Confirming your payment…"}
          </p>
          <p className="mt-1 text-center text-sm text-muted-foreground">This only takes a moment.</p>
          <Skeleton className="mt-8 h-72 rounded-3xl" />
        </div>
      </PageShell>
    );
  }

  if (gate === "signed-out") {
    return (
      <PageShell user={user} logout={logout} mainClassName="app-container flex flex-1 items-center justify-center py-16">
        <StatusCard
          icon={LogIn}
          title="Sign in to see your booking"
          role="status"
          message="Your payment went through, but you're signed out. Sign in with the account you booked with — your booking will appear under My Bookings. If it isn't there within a few minutes, please contact support."
        >
          <Button asChild className="sm:flex-1">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild variant="secondary" className="sm:flex-1">
            <Link href="/contact">Contact support</Link>
          </Button>
        </StatusCard>
      </PageShell>
    );
  }

  if (gate === "missing-session") {
    return (
      <PageShell user={user} logout={logout} mainClassName="app-container flex flex-1 items-center justify-center py-16">
        <StatusCard icon={CircleAlert} title="Payment session not found" message={MISSING_SESSION_MESSAGE}>
          <Button asChild className="sm:flex-1">
            <Link href="/grounds">Browse grounds</Link>
          </Button>
          <Button asChild variant="secondary" className="sm:flex-1">
            <Link href="/player-dashboard?tab=bookings">Go to my bookings</Link>
          </Button>
        </StatusCard>
      </PageShell>
    );
  }

  if (status === "error" || !booking) {
    return (
      <PageShell user={user} logout={logout} mainClassName="app-container flex flex-1 items-center justify-center py-16">
        <StatusCard
          icon={CircleAlert}
          title="Payment received"
          message={
            error ||
            "We received your payment but could not load the booking details. Please check your dashboard for the latest status."
          }
        >
          <Button className="sm:flex-1" onClick={retry}>
            Try again
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={() => router.push("/player-dashboard?tab=bookings")}>
            Go to my bookings
          </Button>
        </StatusCard>
      </PageShell>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 bg-background pb-10 pt-2 md:pb-16 md:pt-12">
        <div className="app-container">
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

