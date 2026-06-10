"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { Footer } from "@/components/layout/footer";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminStatistics } from "@/components/admin/admin-statistics";
import { PendingGrounds } from "@/components/admin/pending-grounds";
import { AllOwners } from "@/components/admin/all-owners";
import { AllPlayers } from "@/components/admin/all-players";
import { VerifiedGrounds } from "@/components/admin/verified-grounds";
import { RevenueAnalytics } from "@/components/admin/revenue-analytics";
import { BookingDetails } from "@/components/admin/booking-details";

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    if (!user || user.role !== "admin") {
      router.push("/login");
    }
  }, [user, router]);

  if (!user || user.role !== "admin") {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <AdminHeader onLogout={logout} />
      <div className="flex flex-1">
        <AdminSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
        <main className="flex-1 bg-gray-50 overflow-y-auto">
          <div className="p-8 max-w-7xl">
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
