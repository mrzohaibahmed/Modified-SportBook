"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminStatistics } from "@/components/admin/admin-statistics";
import { PendingGrounds } from "@/components/admin/pending-grounds";
import { AllOwners } from "@/components/admin/all-owners";
import { AllPlayers } from "@/components/admin/all-players";
import { VerifiedGrounds } from "@/components/admin/verified-grounds";
import { RevenueAnalytics } from "@/components/admin/revenue-analytics";
import { BookingDetails } from "@/components/admin/booking-details";

export default function AdminDashboard() {
  const { user, logout, isLoading } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Wait for the session to be restored before deciding: on a page refresh
  // `user` is briefly null while Firebase reloads it, which used to bounce
  // admins to /login every time.
  useEffect(() => {
    if (isLoading) return;
    if (!user || user.role !== "admin") {
      router.push("/login");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const handleEscape = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [mobileNavOpen]);

  if (!user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-gray-50/80">
      <AdminHeader
        onLogout={logout}
        onMenuToggle={() => setMobileNavOpen((open) => !open)}
      />
      <div className="flex min-w-0 flex-1">
        <AdminSidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          mobileOpen={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
        />
        <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            {activeTab === "overview" && <AdminStatistics />}
            {activeTab === "pending-grounds" && <PendingGrounds />}
            {activeTab === "owners" && <AllOwners />}
            {activeTab === "players" && <AllPlayers />}
            {activeTab === "verified-grounds" && <VerifiedGrounds />}
            {activeTab === "bookings" && <BookingDetails />}
            {activeTab === "revenue" && <RevenueAnalytics />}
          </div>
        </main>
      </div>
    </div>
  );
}
