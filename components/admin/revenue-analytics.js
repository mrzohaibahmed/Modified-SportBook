"use client";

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

const mockRevenueData = [
  {
    month: "January",
    totalRevenue: 500000,
    systemCommission: 50000,
    ownerEarnings: 450000,
    bookings: 125,
  },
  {
    month: "February",
    totalRevenue: 580000,
    systemCommission: 58000,
    ownerEarnings: 522000,
    bookings: 145,
  },
  {
    month: "March",
    totalRevenue: 620000,
    systemCommission: 62000,
    ownerEarnings: 558000,
    bookings: 155,
  },
  {
    month: "April",
    totalRevenue: 750000,
    systemCommission: 75000,
    ownerEarnings: 675000,
    bookings: 188,
  },
  {
    month: "May",
    totalRevenue: 890000,
    systemCommission: 89000,
    ownerEarnings: 801000,
    bookings: 223,
  },
  {
    month: "June",
    totalRevenue: 950000,
    systemCommission: 95000,
    ownerEarnings: 855000,
    bookings: 238,
  },
];

export function RevenueAnalytics() {
  const totalRevenue = mockRevenueData.reduce(
    (sum, item) => sum + item.totalRevenue,
    0
  );
  const totalSystemCommission = mockRevenueData.reduce(
    (sum, item) => sum + item.systemCommission,
    0
  );
  const totalOwnerEarnings = mockRevenueData.reduce(
    (sum, item) => sum + item.ownerEarnings,
    0
  );
  const totalBookings = mockRevenueData.reduce(
    (sum, item) => sum + item.bookings,
    0
  );
  const avgBookingValue = Math.round(totalRevenue / totalBookings);
  const commissionPercentage = Math.round(
    (totalSystemCommission / totalRevenue) * 100
  );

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
            Revenue distribution for the last 6 months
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
                    System Commission (10%)
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Owner Earnings (90%)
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
                {mockRevenueData.map((data, index) => (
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
                      PKR {Math.round(data.totalRevenue / data.bookings)}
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
          <CardDescription>6-month performance overview</CardDescription>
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
                <span className="text-lg font-bold">10%</span>
              </div>
              <div className="flex items-center justify-between pb-4">
                <span className="text-gray-600">Owner Rate</span>
                <span className="text-lg font-bold">90%</span>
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
