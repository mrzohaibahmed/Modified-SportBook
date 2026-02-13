"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * @typedef {Object} Ground
 * @property {string} id
 * @property {string} name
 * @property {string} address
 * @property {string} owner
 * @property {string} ownerEmail
 * @property {number} courts
 * @property {number} price
 * @property {boolean} verified
 * @property {string} verifiedDate
 * @property {string[]} images
 * @property {string[]} sports
 * @property {number} bookings
 */

const mockVerifiedGrounds = [
  {
    id: "1",
    name: "Champions Arena",
    address: "Karachi, Pakistan",
    owner: "Ali Ahmed",
    ownerEmail: "ali@example.com",
    courts: 4,
    price: 5000,
    verified: true,
    verifiedDate: "2024-01-15",
    images: ["/modern-futsal-court-with-orange-and-blue-lighting.jpg"],
    sports: ["Football", "Futsal"],
    bookings: 45,
  },
  {
    id: "2",
    name: "Sports Complex",
    address: "Lahore, Pakistan",
    owner: "Fatima Khan",
    ownerEmail: "fatima@example.com",
    courts: 6,
    price: 4500,
    verified: true,
    verifiedDate: "2024-01-10",
    images: ["/indoor-futsal-court.jpg"],
    sports: ["Cricket", "Badminton"],
    bookings: 62,
  },
  {
    id: "3",
    name: "Elite Sports Hub",
    address: "Islamabad, Pakistan",
    owner: "Hassan Malik",
    ownerEmail: "hassan@example.com",
    courts: 3,
    price: 3500,
    verified: true,
    verifiedDate: "2024-01-08",
    images: ["/professional-futsal-court-with-blue-and-orange-col.jpg"],
    sports: ["Tennis", "Badminton"],
    bookings: 38,
  },
];

export function VerifiedGrounds() {
  const [selectedGround, setSelectedGround] = useState(null);
  const [grounds] = useState(mockVerifiedGrounds);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Verified
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{grounds.length}</div>
            <p className="text-xs text-gray-500">Active grounds</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Courts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {grounds.reduce((sum, g) => sum + g.courts, 0)}
            </div>
            <p className="text-xs text-gray-500">Across all grounds</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Bookings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {grounds.reduce((sum, g) => sum + g.bookings, 0)}
            </div>
            <p className="text-xs text-gray-500">All time</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Price</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              PKR{" "}
              {Math.round(
                grounds.reduce((sum, g) => sum + g.price, 0) / grounds.length
              )}
            </div>
            <p className="text-xs text-gray-500">Per hour</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Verified Grounds</CardTitle>
          <CardDescription>
            Active grounds currently available for booking
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">
                    Ground Name
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">Owner</th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Location
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">Courts</th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Price/Hour
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Bookings
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">
                    Verified Date
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {grounds.map((ground) => (
                  <tr key={ground.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium">{ground.name}</td>
                    <td className="py-3 px-4">{ground.owner}</td>
                    <td className="py-3 px-4 text-gray-600">
                      {ground.address}
                    </td>
                    <td className="py-3 px-4">{ground.courts}</td>
                    <td className="py-3 px-4">PKR {ground.price}</td>
                    <td className="py-3 px-4">{ground.bookings}</td>
                    <td className="py-3 px-4 text-gray-600">
                      {ground.verifiedDate}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setSelectedGround(ground)}
                        className="text-orange hover:underline font-medium"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {selectedGround && (
        <Card className="border-2 border-orange">
          <CardHeader className="bg-orange/5">
            <CardTitle>{selectedGround.name}</CardTitle>
            <CardDescription>Ground Details and Performance</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="font-semibold mb-4">Owner Information</h3>
                <div className="space-y-2">
                  <p className="text-sm">
                    <span className="text-gray-600">Name:</span>{" "}
                    {selectedGround.owner}
                  </p>
                  <p className="text-sm">
                    <span className="text-gray-600">Email:</span>{" "}
                    {selectedGround.ownerEmail}
                  </p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold mb-4">Facility Details</h3>
                <div className="space-y-2">
                  <p className="text-sm">
                    <span className="text-gray-600">Address:</span>{" "}
                    {selectedGround.address}
                  </p>
                  <p className="text-sm">
                    <span className="text-gray-600">Courts:</span>{" "}
                    {selectedGround.courts}
                  </p>
                  <p className="text-sm">
                    <span className="text-gray-600">Price per Hour:</span> PKR{" "}
                    {selectedGround.price}
                  </p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold mb-4">Sports Offered</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedGround.sports.map((sport) => (
                    <span
                      key={sport}
                      className="bg-blue-100 text-blue-800 text-xs px-3 py-1 rounded-full"
                    >
                      {sport}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-semibold mb-4">Performance Metrics</h3>
                <div className="space-y-2">
                  <p className="text-sm">
                    <span className="text-gray-600">Total Bookings:</span>{" "}
                    {selectedGround.bookings}
                  </p>
                  <p className="text-sm">
                    <span className="text-gray-600">Verified:</span>{" "}
                    <span className="text-green-600 font-semibold">Yes</span>
                  </p>
                  <p className="text-sm">
                    <span className="text-gray-600">Verified Date:</span>{" "}
                    {selectedGround.verifiedDate}
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={() => setSelectedGround(null)}
              className="mt-6 px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
            >
              Close
            </button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
