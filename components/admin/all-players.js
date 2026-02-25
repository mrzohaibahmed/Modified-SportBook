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
  const [players, setPlayers] = useState([]);
  const [summary, setSummary] = useState({
    totalPlayers: 0,
    activePlayers: 0,
    totalBookings: 0,
    avgBookingsPerPlayer: 0,
  });

  useEffect(() => {
    const loadPlayers = async () => {
      try {
        const res = await fetch("/api/admin/players");
        if (!res.ok) return;
        const data = await res.json();
        setPlayers(data.players || []);
        setSummary(data.summary || summary);
      } catch (e) {
        console.error("Failed to load players", e);
      }
    };
    loadPlayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
              <p className="text-2xl font-bold text-navy">
                {summary.totalPlayers}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Active Players</p>
              <p className="text-2xl font-bold text-accent-green">
                {summary.activePlayers}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Bookings</p>
              <p className="text-2xl font-bold text-accent-blue">
                {summary.totalBookings}
              </p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Avg Bookings/Player</p>
              <p className="text-2xl font-bold text-orange">
                {summary.avgBookingsPerPlayer}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
