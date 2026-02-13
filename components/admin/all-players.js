"use client";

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
 * @typedef {Object} Player
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {string} phone
 * @property {string} registeredDate
 * @property {number} totalBookings
 * @property {number} favoriteGrounds
 * @property {"active" | "inactive"} status
 * @property {string} lastBooking
 */

export function AllPlayers() {
  // Mock data - replace with actual API calls
  const players = [
    {
      id: "1",
      name: "Ali Raza",
      email: "ali@email.com",
      phone: "+92-300-1111111",
      registeredDate: "2024-03-10",
      totalBookings: 24,
      favoriteGrounds: 5,
      status: "active",
      lastBooking: "2025-01-20",
    },
    {
      id: "2",
      name: "Sara Khan",
      email: "sara@email.com",
      phone: "+92-321-2222222",
      registeredDate: "2024-04-15",
      totalBookings: 18,
      favoriteGrounds: 3,
      status: "active",
      lastBooking: "2025-01-22",
    },
    {
      id: "3",
      name: "Hassan Ahmed",
      email: "hassan.a@email.com",
      phone: "+92-333-3333333",
      registeredDate: "2024-02-20",
      totalBookings: 42,
      favoriteGrounds: 8,
      status: "active",
      lastBooking: "2025-01-23",
    },
    {
      id: "4",
      name: "Aisha Khan",
      email: "aisha@email.com",
      phone: "+92-314-4444444",
      registeredDate: "2024-01-05",
      totalBookings: 35,
      favoriteGrounds: 6,
      status: "active",
      lastBooking: "2025-01-19",
    },
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold text-navy mb-8">
        All Registered Players
      </h1>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-navy text-white">
            <tr>
              <th className="px-6 py-4 text-left font-semibold">Name</th>
              <th className="px-6 py-4 text-left font-semibold">Email</th>
              <th className="px-6 py-4 text-left font-semibold">Phone</th>
              <th className="px-6 py-4 text-center font-semibold">Bookings</th>
              <th className="px-6 py-4 text-center font-semibold">Favorites</th>
              <th className="px-6 py-4 text-center font-semibold">
                Last Booking
              </th>
              <th className="px-6 py-4 text-center font-semibold">Status</th>
              <th className="px-6 py-4 text-center font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {players.map((player) => (
              <tr key={player.id} className="border-b hover:bg-muted-gray">
                <td className="px-6 py-4 font-semibold text-navy">
                  {player.name}
                </td>
                <td className="px-6 py-4 text-gray-600">{player.email}</td>
                <td className="px-6 py-4 text-gray-600">{player.phone}</td>
                <td className="px-6 py-4 text-center font-semibold text-orange">
                  {player.totalBookings}
                </td>
                <td className="px-6 py-4 text-center font-semibold text-navy">
                  {player.favoriteGrounds}
                </td>
                <td className="px-6 py-4 text-center text-gray-600">
                  {player.lastBooking}
                </td>
                <td className="px-6 py-4 text-center">
                  <Badge
                    className={
                      player.status === "active"
                        ? "bg-accent-green text-white"
                        : "bg-gray-400 text-white"
                    }
                  >
                    {player.status}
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
          <CardTitle>Player Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Players</p>
              <p className="text-2xl font-bold text-navy">{players.length}</p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Active Players</p>
              <p className="text-2xl font-bold text-accent-green">
                {players.filter((p) => p.status === "active").length}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Bookings</p>
              <p className="text-2xl font-bold text-accent-blue">
                {players.reduce((sum, p) => sum + p.totalBookings, 0)}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Avg Bookings/Player</p>
              <p className="text-2xl font-bold text-orange">
                {Math.round(
                  players.reduce((sum, p) => sum + p.totalBookings, 0) /
                    players.length
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
