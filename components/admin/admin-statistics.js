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
} from "lucide-react";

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
        const res = await fetch("/api/admin/overview");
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
      <h1 className="text-4xl font-bold text-navy mb-2">Dashboard Overview</h1>
      <p className="text-gray-600 mb-8 font-medium">
        Monitor and manage all platform activities
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* Pending Grounds Card */}
        <Card className="border-l-4 border-orange hover:shadow-xl transition-all bg-white">
          <CardHeader className="pb-4 bg-gradient-to-r from-orange/5 to-transparent">
            <CardTitle className="flex items-center gap-2 text-orange font-bold text-lg">
              <AlertCircle size={22} />
              Pending Grounds
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-5xl font-bold text-navy">
              {stats.pendingGrounds}
            </div>
            <p className="text-sm text-gray-600 mt-3 font-medium">
              Awaiting verification
            </p>
          </CardContent>
        </Card>

        {/* Total Owners Card */}
        <Card className="border-l-4 border-blue-500 hover:shadow-xl transition-all bg-white">
          <CardHeader className="pb-4 bg-gradient-to-r from-blue-500/5 to-transparent">
            <CardTitle className="flex items-center gap-2 text-blue-600 font-bold text-lg">
              <Building2 size={22} />
              Total Owners
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-5xl font-bold text-navy">
              {stats.totalOwners}
            </div>
            <p className="text-sm text-gray-600 mt-3 font-medium">
              Registered owners
            </p>
          </CardContent>
        </Card>

        {/* Total Players Card */}
        <Card className="border-l-4 border-green-500 hover:shadow-xl transition-all bg-white">
          <CardHeader className="pb-4 bg-gradient-to-r from-green-500/5 to-transparent">
            <CardTitle className="flex items-center gap-2 text-green-600 font-bold text-lg">
              <Users size={22} />
              Total Players
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-5xl font-bold text-navy">
              {stats.totalPlayers}
            </div>
            <p className="text-sm text-gray-600 mt-3 font-medium">
              Active players
            </p>
          </CardContent>
        </Card>

        {/* Verified Grounds Card */}
        <Card className="border-l-4 border-green-500 hover:shadow-xl transition-all bg-white">
          <CardHeader className="pb-4 bg-gradient-to-r from-green-500/5 to-transparent">
            <CardTitle className="flex items-center gap-2 text-green-600 font-bold text-lg">
              <Building2 size={22} />
              Verified Grounds
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-5xl font-bold text-navy">
              {stats.verifiedGrounds}
            </div>
            <p className="text-sm text-gray-600 mt-3 font-medium">
              Active on platform
            </p>
          </CardContent>
        </Card>

        {/* Total Bookings Card */}
        <Card className="border-l-4 border-blue-500 hover:shadow-xl transition-all bg-white">
          <CardHeader className="pb-4 bg-gradient-to-r from-blue-500/5 to-transparent">
            <CardTitle className="flex items-center gap-2 text-blue-600 font-bold text-lg">
              <TrendingUp size={22} />
              Total Bookings
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-5xl font-bold text-navy">
              {stats.totalBookings}
            </div>
            <p className="text-sm text-gray-600 mt-3 font-medium">
              All-time bookings
            </p>
          </CardContent>
        </Card>

        {/* Total Revenue Card */}
        <Card className="border-l-4 border-orange hover:shadow-xl transition-all bg-white">
          <CardHeader className="pb-4 bg-gradient-to-r from-orange/5 to-transparent">
            <CardTitle className="flex items-center gap-2 text-orange font-bold text-lg">
              <TrendingUp size={22} />
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-3xl font-bold text-navy">
              {formatPKR(stats.totalRevenue)}
            </div>
            <p className="text-sm text-gray-600 mt-3 font-medium">
              Gross booking volume
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Activity Summary */}
      <Card className="border-0 shadow-md">
        <CardHeader className="pb-4 border-b border-gray-200">
          <CardTitle className="text-xl font-bold text-navy">
            Recent Activity Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-3">
            <div className="flex justify-between items-center p-5 bg-orange/5 border border-orange/20 rounded-lg hover:bg-orange/10 transition-colors">
              <span className="text-navy font-semibold">
                New bookings today
              </span>
              <span className="text-orange font-bold text-2xl">
                {stats.newBookingsToday}
              </span>
            </div>
            <div className="flex justify-between items-center p-5 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors">
              <span className="text-navy font-semibold">
                Grounds pending approval
              </span>
              <span className="text-red-600 font-bold text-2xl">
                {stats.pendingGrounds}
              </span>
            </div>
            <div className="flex justify-between items-center p-5 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition-colors">
              <span className="text-navy font-semibold">
                Active users (last 7 days)
              </span>
              <span className="text-green-600 font-bold text-2xl">
                {stats.activeUsersRecent}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

