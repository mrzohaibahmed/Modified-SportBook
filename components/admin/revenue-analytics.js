"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  ResponsiveContainer,
} from "recharts";
import { motion } from "framer-motion";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { TrendingUp } from "lucide-react";
import { formatPKR } from "@/lib/currency";
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";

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
        const res = await authFetch("/api/admin/revenue", adminFetchOptions);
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
  const ownerPercentage = 100 - commissionPercentage;

  const formatMonth = (value) => {
    if (!value || typeof value !== "string") return value;
    const [y, m] = value.split("-");
    const monthIndex = Number(m) - 1;
    const dt = new Date(Number(y), monthIndex, 1);
    if (Number.isNaN(dt.getTime())) return value;
    return dt.toLocaleString("en-US", { month: "short" });
  };

  const formatCurrency = (value) => `PKR ${Number(value || 0).toLocaleString("en-US")}`;
  const formatCurrencyCompact = (value) =>
    `PKR ${Number(value || 0).toLocaleString("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    })}`;

  const monthlyData = rows.map((item) => ({
    ...item,
    avgBookingValue:
      item.bookings > 0 ? Math.round(item.totalRevenue / item.bookings) : 0,
  }));

  const distributionData = [
    {
      name: "Owner Earnings",
      value: totalOwnerEarnings,
      percentage: ownerPercentage,
      color: "#22c55e",
    },
    {
      name: "System Commission",
      value: totalSystemCommission,
      percentage: commissionPercentage,
      color: "#f97316",
    },
  ];

  const chartCardClass =
    "rounded-xl border border-gray-200 shadow-sm bg-white transition-shadow duration-300 hover:shadow-md";
  const [activePieIndex, setActivePieIndex] = useState(null);
  const [activeBarIndex, setActiveBarIndex] = useState(null);

  const containerVariants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 16 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.85, ease: "easeInOut" },
    },
  };

  const tooltipStyle = {
    borderRadius: "10px",
    border: "1px solid #e5e7eb",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
    transition: "all 260ms ease-in-out",
  };

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      <AdminPageHeader
        title="Revenue & Analytics"
        description="Track platform revenue, commission earnings, and booking trends over time."
        icon={TrendingUp}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-navy">
              {formatPKR(totalRevenue)}
            </div>
            <p className="text-xs text-gray-500">All bookings combined</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Platform Commission
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange">
              {formatPKR(totalSystemCommission)}
            </div>
            <p className="text-xs text-gray-500">
              {commissionPercentage}% of total revenue
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Owner Payouts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent-green">
              {formatPKR(totalOwnerEarnings)}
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={cardVariants}>
          <Card className={chartCardClass}>
          <CardHeader>
            <CardTitle>Monthly Revenue Trends</CardTitle>
            <CardDescription>
              Total revenue, owner earnings and system commission by month
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData} margin={{ top: 8, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tickFormatter={formatMonth} />
                  <YAxis tickFormatter={formatCurrencyCompact} width={75} />
                  <Tooltip
                    formatter={(val, name) => [formatCurrency(val), name]}
                    labelFormatter={(label) => formatMonth(label)}
                    contentStyle={tooltipStyle}
                    cursor={{ stroke: "#cbd5e1", strokeDasharray: "4 4" }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="totalRevenue"
                    name="Total Revenue"
                    stroke="#0f172a"
                    strokeWidth={3}
                    dot={{ r: 3, strokeWidth: 2, stroke: "#0f172a", fill: "#fff" }}
                    activeDot={{ r: 7, strokeWidth: 2, stroke: "#0f172a", fill: "#fff" }}
                    isAnimationActive
                    animationDuration={1700}
                    animationBegin={220}
                    animationEasing="ease-in-out"
                  />
                  <Line
                    type="monotone"
                    dataKey="ownerEarnings"
                    name="Owner Earnings"
                    stroke="#22c55e"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, strokeWidth: 2, stroke: "#22c55e", fill: "#fff" }}
                    activeDot={{ r: 6, strokeWidth: 2, stroke: "#22c55e", fill: "#fff" }}
                    isAnimationActive
                    animationDuration={1850}
                    animationBegin={420}
                    animationEasing="ease-in-out"
                  />
                  <Line
                    type="monotone"
                    dataKey="systemCommission"
                    name="System Commission"
                    stroke="#f97316"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, strokeWidth: 2, stroke: "#f97316", fill: "#fff" }}
                    activeDot={{ r: 6, strokeWidth: 2, stroke: "#f97316", fill: "#fff" }}
                    isAnimationActive
                    animationDuration={2000}
                    animationBegin={620}
                    animationEasing="ease-in-out"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={cardVariants}>
          <Card className={chartCardClass}>
          <CardHeader>
            <CardTitle>Revenue Distribution</CardTitle>
            <CardDescription>
              Owner share vs system commission
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full px-2 md:px-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 12, right: 12, bottom: 12, left: 12 }}>
                  <Pie
                    data={distributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={92}
                    innerRadius={56}
                    paddingAngle={3}
                    label={({ percentage }) => `${percentage}%`}
                    labelLine={false}
                    isAnimationActive
                    animationDuration={2400}
                    animationBegin={500}
                    animationEasing="ease-in-out"
                    startAngle={450}
                    endAngle={90}
                    onMouseEnter={(_, index) => setActivePieIndex(index)}
                    onMouseLeave={() => setActivePieIndex(null)}
                  >
                    {distributionData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        stroke={activePieIndex === index ? "#0f172a" : "transparent"}
                        strokeWidth={activePieIndex === index ? 2 : 0}
                        style={{
                          transform: activePieIndex === index ? "scale(1.03)" : "scale(1)",
                          transformOrigin: "center",
                          transition: "all 280ms ease-in-out",
                          filter: activePieIndex === index ? "brightness(1.02)" : "none",
                        }}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={tooltipStyle} />
                  <Legend
                    verticalAlign="bottom"
                    align="center"
                    formatter={(value, _entry, idx) =>
                      `${value} (${distributionData[idx]?.percentage ?? 0}%)`
                    }
                    wrapperStyle={{ paddingTop: 8 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={cardVariants}>
          <Card className={chartCardClass}>
          <CardHeader>
            <CardTitle>Monthly Bookings</CardTitle>
            <CardDescription>
              Number of completed booking transactions each month
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tickFormatter={formatMonth} />
                  <YAxis allowDecimals={false} />
                  <Tooltip
                    formatter={(val) => [val, "Bookings"]}
                    labelFormatter={(label) => formatMonth(label)}
                    contentStyle={tooltipStyle}
                  />
                  <Legend />
                  <Bar
                    dataKey="bookings"
                    name="Bookings"
                    fill="#60a5fa"
                    radius={[8, 8, 0, 0]}
                    isAnimationActive
                    animationDuration={1700}
                    animationBegin={700}
                    animationEasing="ease-in-out"
                    onMouseEnter={(_, index) => setActiveBarIndex(index)}
                    onMouseLeave={() => setActiveBarIndex(null)}
                  >
                    {monthlyData.map((entry, index) => (
                      <Cell
                        key={`bar-${entry.month}`}
                        fill={activeBarIndex === index ? "#3b82f6" : "#60a5fa"}
                        style={{
                          transition: "all 260ms ease-in-out",
                          filter: activeBarIndex === index ? "brightness(1.05)" : "none",
                        }}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={cardVariants}>
          <Card className={chartCardClass}>
          <CardHeader>
            <CardTitle>Average Booking Value Trend</CardTitle>
            <CardDescription>
              Average PKR value per booking across months
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData} margin={{ top: 8, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tickFormatter={formatMonth} />
                  <YAxis tickFormatter={formatCurrencyCompact} width={75} />
                  <Tooltip
                    formatter={(val) => [formatCurrency(val), "Avg Booking Value"]}
                    labelFormatter={(label) => formatMonth(label)}
                    contentStyle={tooltipStyle}
                    cursor={{ stroke: "#cbd5e1", strokeDasharray: "4 4" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgBookingValue"
                    name="Avg Booking Value"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    dot={{ r: 3, strokeWidth: 2, stroke: "#8b5cf6", fill: "#fff" }}
                    activeDot={{ r: 7, strokeWidth: 2, stroke: "#8b5cf6", fill: "#fff" }}
                    isAnimationActive
                    animationDuration={1800}
                    animationBegin={760}
                    animationEasing="ease-in-out"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}

