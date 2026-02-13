"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function PaymentCancelPage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 py-8 bg-muted-gray">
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
                  onClick={() => router.back()}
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

