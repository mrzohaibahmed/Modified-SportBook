"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * @typedef {Object} Owner
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {string} phone
 * @property {string} registeredDate
 * @property {number} groundsCount
 * @property {number} totalBookings
 * @property {"active" | "inactive"} status
 */

export function AllOwners() {
  const [owners, setOwners] = useState([]);
  const [summary, setSummary] = useState({
    totalOwners: 0,
    activeOwners: 0,
    totalGrounds: 0,
    totalBookings: 0,
  });

  useEffect(() => {
    const loadOwners = async () => {
      try {
        const res = await fetch("/api/admin/owners");
        if (!res.ok) return;
        const data = await res.json();
        setOwners(data.owners || []);
        setSummary(data.summary || summary);
      } catch (e) {
        console.error("Failed to load owners", e);
      }
    };
    loadOwners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <h1 className="text-3xl font-bold text-navy mb-8">
        All Registered Owners
      </h1>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-navy text-white">
            <tr>
              <th className="px-6 py-4 text-left font-semibold">Name</th>
              <th className="px-6 py-4 text-left font-semibold">Email</th>
              <th className="px-6 py-4 text-left font-semibold">Phone</th>
              <th className="px-6 py-4 text-center font-semibold">Grounds</th>
              <th className="px-6 py-4 text-center font-semibold">
                Total Bookings
              </th>
              <th className="px-6 py-4 text-center font-semibold">Status</th>
              <th className="px-6 py-4 text-center font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {owners.map((owner) => (
              <tr key={owner.id} className="border-b hover:bg-muted-gray">
                <td className="px-6 py-4 font-semibold text-navy">
                  {owner.name}
                </td>
                <td className="px-6 py-4 text-gray-600">{owner.email}</td>
                <td className="px-6 py-4 text-gray-600">{owner.phone}</td>
                <td className="px-6 py-4 text-center font-semibold text-navy">
                  {owner.groundsCount}
                </td>
                <td className="px-6 py-4 text-center font-semibold text-orange">
                  {owner.totalBookings}
                </td>
                <td className="px-6 py-4 text-center">
                  <Badge
                    className={
                      owner.status === "active"
                        ? "bg-accent-green text-white"
                        : "bg-gray-400 text-white"
                    }
                  >
                    {owner.status}
                  </Badge>
                </td>
                <td className="px-6 py-4 text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-accent-blue hover:text-accent-blue hover:bg-accent-blue/10"
                  >
                    <Eye size={16} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Owner Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Owners</p>
              <p className="text-2xl font-bold text-navy">
                {summary.totalOwners}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Active Owners</p>
              <p className="text-2xl font-bold text-accent-green">
                {summary.activeOwners}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Grounds</p>
              <p className="text-2xl font-bold text-accent-blue">
                {summary.totalGrounds}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Bookings</p>
              <p className="text-2xl font-bold text-orange">
                {summary.totalBookings}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
