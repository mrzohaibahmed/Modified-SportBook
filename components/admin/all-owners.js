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
 * @property {string} cnic
 * @property {string} cnicFrontImage
 * @property {string} cnicBackImage
 * @property {string} registeredDate
 * @property {number} groundsCount
 * @property {number} totalBookings
 * @property {"active" | "inactive"} status
 */

export function AllOwners() {
  const [owners, setOwners] = useState([]);
  const [selectedOwner, setSelectedOwner] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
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

  const openOwnerDetails = (owner) => {
    setSelectedOwner(owner);
    setShowDetails(true);
  };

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
              <th className="px-6 py-4 text-left font-semibold">CNIC</th>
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
                <td className="px-6 py-4 text-gray-600 max-w-[520px] whitespace-normal break-words">
                  {owner.email}
                </td>
                <td className="px-6 py-4 text-gray-600">
                  {owner.cnic || "—"}
                </td>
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
                        ? "bg-emerald-600 text-white"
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
                    onClick={() => openOwnerDetails(owner)}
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

      {showDetails && selectedOwner && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>{selectedOwner.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-navy mb-2">Owner Information</h4>
                <p className="text-gray-600">Email: {selectedOwner.email}</p>
                <p className="text-gray-600">
                  CNIC: {selectedOwner.cnic || "Not provided"}
                </p>
                <p className="text-gray-600">
                  Registered: {selectedOwner.registeredDate || "—"}
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">Activity</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Grounds</p>
                    <p className="font-semibold text-navy">
                      {selectedOwner.groundsCount}
                    </p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Total Bookings</p>
                    <p className="font-semibold text-navy">
                      {selectedOwner.totalBookings}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">CNIC Documents</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Front Side</p>
                    {selectedOwner.cnicFrontImage ? (
                      <img
                        src={selectedOwner.cnicFrontImage}
                        alt={`${selectedOwner.name} CNIC front`}
                        className="h-48 w-full rounded-lg border object-cover"
                      />
                    ) : (
                      <div className="h-48 w-full rounded-lg border bg-muted-gray flex items-center justify-center text-gray-400 text-sm">
                        Not uploaded
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Back Side</p>
                    {selectedOwner.cnicBackImage ? (
                      <img
                        src={selectedOwner.cnicBackImage}
                        alt={`${selectedOwner.name} CNIC back`}
                        className="h-48 w-full rounded-lg border object-cover"
                      />
                    ) : (
                      <div className="h-48 w-full rounded-lg border bg-muted-gray flex items-center justify-center text-gray-400 text-sm">
                        Not uploaded
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <Button
                onClick={() => setShowDetails(false)}
                variant="outline"
                className="w-full border-2 border-gray-300 bg-white text-navy font-semibold shadow-sm transition-colors hover:bg-gray-50"
              >
                Close
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
