"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Users,
  Building2,
  TrendingUp,
  AlertCircle,
  LayoutDashboard,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

function OverviewStatCard({ title, value, subtitle, icon: Icon, accentClass, borderClass, gradientClass }) {
  return (
    <Card
      className={cn(
        "overflow-hidden border-l-4 bg-white shadow-sm transition-all duration-200 hover:shadow-md",
        borderClass
      )}
    >
      <CardHeader className={cn("space-y-0 px-4 py-3 pb-2", gradientClass)}>
        <CardTitle
          className={cn("flex items-center gap-2 text-sm font-semibold", accentClass)}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0">
        <div className="text-2xl font-bold text-navy lg:text-3xl">{value}</div>
        <p className="mt-1 text-xs font-medium text-gray-600">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

export function AdminStatistics() {
  const [stats, setStats] = useState({
    pendingGrounds: 0,
    totalOwners: 0,
    totalPlayers: 0,
    totalRevenue: 0,
    verifiedGrounds: 0,
    totalBookings: 0,
    newBookingsToday: 0,
    activeUsersRecent: 0,
  });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const res = await authFetch("/api/admin/overview", adminFetchOptions);
        if (!res.ok) return;
        const data = await res.json();
        setStats((prev) => ({ ...prev, ...data }));
      } catch (e) {
        console.error("Failed to load admin overview", e);
      }
    };
    loadStats();
  }, []);

  const formatPKR = (amount) => {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  return (
    <div>
      <AdminPageHeader
        title="Dashboard Overview"
        description="Monitor and manage all platform activities."
        icon={LayoutDashboard}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:mb-8 lg:grid-cols-3 lg:gap-5">
        <OverviewStatCard
          title="Pending Grounds"
          value={stats.pendingGrounds}
          subtitle="Awaiting verification"
          icon={AlertCircle}
          accentClass="text-orange"
          borderClass="border-orange"
          gradientClass="bg-gradient-to-r from-orange/5 to-transparent"
        />
        <OverviewStatCard
          title="Total Owners"
          value={stats.totalOwners}
          subtitle="Registered owners"
          icon={Building2}
          accentClass="text-blue-600"
          borderClass="border-blue-500"
          gradientClass="bg-gradient-to-r from-blue-500/5 to-transparent"
        />
        <OverviewStatCard
          title="Total Players"
          value={stats.totalPlayers}
          subtitle="Active players"
          icon={Users}
          accentClass="text-green-600"
          borderClass="border-green-500"
          gradientClass="bg-gradient-to-r from-green-500/5 to-transparent"
        />
        <OverviewStatCard
          title="Verified Grounds"
          value={stats.verifiedGrounds}
          subtitle="Active on platform"
          icon={Building2}
          accentClass="text-green-600"
          borderClass="border-green-500"
          gradientClass="bg-gradient-to-r from-green-500/5 to-transparent"
        />
        <OverviewStatCard
          title="Total Bookings"
          value={stats.totalBookings}
          subtitle="All-time bookings"
          icon={TrendingUp}
          accentClass="text-blue-600"
          borderClass="border-blue-500"
          gradientClass="bg-gradient-to-r from-blue-500/5 to-transparent"
        />
        <Card className="overflow-hidden border-l-4 border-orange bg-white shadow-sm transition-all duration-200 hover:shadow-md">
          <CardHeader className="space-y-0 bg-gradient-to-r from-orange/5 to-transparent px-4 py-3 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-orange">
              <TrendingUp className="size-4 shrink-0" aria-hidden />
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <div className="text-xl font-bold text-navy lg:text-2xl">
              {formatPKR(stats.totalRevenue)}
            </div>
            <p className="mt-1 text-xs font-medium text-gray-600">
              Gross booking volume
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden border-gray-200/80 bg-white shadow-sm">
        <CardHeader className="border-b border-gray-100 px-4 py-3 pb-3 lg:px-6 lg:pb-4">
          <CardTitle className="text-sm font-semibold text-navy lg:text-base">
            Recent Activity Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4 lg:px-6 lg:pt-5">
          <div className="space-y-2.5 lg:space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-orange/20 bg-orange/5 p-3 transition-colors hover:bg-orange/10 lg:p-4">
              <span className="text-sm font-semibold text-navy lg:text-base">
                New bookings today
              </span>
              <span className="text-xl font-bold text-orange lg:text-2xl">
                {stats.newBookingsToday}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 transition-colors hover:bg-red-100/80 lg:p-4">
              <span className="text-sm font-semibold text-navy lg:text-base">
                Grounds pending approval
              </span>
              <span className="text-xl font-bold text-red-600 lg:text-2xl">
                {stats.pendingGrounds}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-3 transition-colors hover:bg-green-100/80 lg:p-4">
              <span className="text-sm font-semibold text-navy lg:text-base">
                Active users (last 7 days)
              </span>
              <span className="text-xl font-bold text-green-600 lg:text-2xl">
                {stats.activeUsersRecent}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
