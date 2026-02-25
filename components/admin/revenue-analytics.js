"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * @typedef {Object} RevenueData
 * @property {string} month
 * @property {number} totalRevenue
 * @property {number} systemCommission
 * @property {number} ownerEarnings
 * @property {number} bookings
 */

export function RevenueAnalytics() {
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({
    totalRevenue: 0,
    totalSystemCommission: 0,
    totalOwnerEarnings: 0,
    totalBookings: 0,
  });
  const [commissionRate, setCommissionRate] = useState(0.1);

  useEffect(() => {
    const loadRevenue = async () => {
      try {
        const res = await fetch("/api/admin/revenue");
        if (!res.ok) return;
        const data = await res.json();
        setRows(data.monthly || []);
        setTotals(data.totals || totals);
        if (typeof data.commissionRate === "number") {
          setCommissionRate(data.commissionRate);
        }
      } catch (e) {
        console.error("Failed to load revenue analytics", e);
      }
    };
    loadRevenue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalRevenue = totals.totalRevenue || 0;
  const totalSystemCommission = totals.totalSystemCommission || 0;
  const totalOwnerEarnings = totals.totalOwnerEarnings || 0;
  const totalBookings = totals.totalBookings || 0;
  const avgBookingValue =
    totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0;
  const commissionPercentage =
    totalRevenue > 0
      ? Math.round((totalSystemCommission / totalRevenue) * 100)
      : Math.round(commissionRate * 100);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              PKR {(totalRevenue / 100000).toFixed(1)}L
            </div>
            <p className="text-xs text-gray-500">All bookings combined</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              System Commission
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              PKR {(totalSystemCommission / 100000).toFixed(1)}L
            </div>
            <p className="text-xs text-gray-500">
              {commissionPercentage}% of total revenue
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Owner Earnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              PKR {(totalOwnerEarnings / 100000).toFixed(1)}L
            </div>
            <p className="text-xs text-gray-500">Distributed to owners</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Bookings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalBookings}</div>
            <p className="text-xs text-gray-500">Successful transactions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Avg Booking Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">PKR {avgBookingValue}</div>
            <p className="text-xs text-gray-500">Per booking</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly Revenue Breakdown</CardTitle>
          <CardDescription>
            Revenue distribution for the last {rows.length} months
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">Month</th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Total Revenue
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    System Commission ({Math.round(commissionRate * 100)}%)
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Owner Earnings ({100 - Math.round(commissionRate * 100)}%)
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Bookings
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Avg Per Booking
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((data, index) => (
                  <tr key={index} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium">{data.month}</td>
                    <td className="py-3 px-4">
                      <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-semibold">
                        PKR {(data.totalRevenue / 1000).toFixed(0)}K
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="bg-orange-100 text-orange px-3 py-1 rounded-full text-xs font-semibold">
                        PKR {(data.systemCommission / 1000).toFixed(0)}K
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-semibold">
                        PKR {(data.ownerEarnings / 1000).toFixed(0)}K
                      </span>
                    </td>
                    <td className="py-3 px-4">{data.bookings}</td>
                    <td className="py-3 px-4">
                      PKR{" "}
                      {data.bookings > 0
                        ? Math.round(data.totalRevenue / data.bookings)
                        : 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Revenue Summary</CardTitle>
          <CardDescription>Recent performance overview</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-4 border-b">
                <span className="text-gray-600">Total Revenue</span>
                <span className="text-2xl font-bold text-green-600">
                  PKR {(totalRevenue / 100000).toFixed(2)}L
                </span>
              </div>
              <div className="flex items-center justify-between pb-4 border-b">
                <span className="text-gray-600">Commission Rate</span>
                <span className="text-lg font-bold">
                  {Math.round(commissionRate * 100)}%
                </span>
              </div>
              <div className="flex items-center justify-between pb-4">
                <span className="text-gray-600">Owner Rate</span>
                <span className="text-lg font-bold">
                  {100 - Math.round(commissionRate * 100)}%
                </span>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-4 border-b">
                <span className="text-gray-600">
                  System Commission Earned
                </span>
                <span className="text-2xl font-bold text-orange">
                  PKR {(totalSystemCommission / 100000).toFixed(2)}L
                </span>
              </div>
              <div className="flex items-center justify-between pb-4 border-b">
                <span className="text-gray-600">
                  Owner Earnings Distributed
                </span>
                <span className="text-lg font-bold">
                  PKR {(totalOwnerEarnings / 100000).toFixed(2)}L
                </span>
              </div>
              <div className="flex items-center justify-between pb-4">
                <span className="text-gray-600">Total Transactions</span>
                <span className="text-lg font-bold">{totalBookings}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

