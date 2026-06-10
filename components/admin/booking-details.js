"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { formatPKR } from "@/lib/currency";

function statusBadgeClass(status) {
  switch (status) {
    case "paid":
    case "confirmed":
    case "completed":
      return "bg-emerald-600 text-white";
    case "cancelled":
      return "bg-red-600 text-white";
    case "pending":
      return "bg-amber-500 text-white";
    default:
      return "bg-gray-400 text-white";
  }
}

function bookingStatusBadgeClass(status) {
  switch (status) {
    case "confirmed":
      return "bg-emerald-600 text-white";
    case "completed":
      return "bg-accent-blue text-white";
    case "cancelled":
      return "bg-red-600 text-white";
    case "pending":
      return "bg-amber-500 text-white";
    default:
      return "bg-gray-400 text-white";
  }
}

export function BookingDetails() {
  const [bookings, setBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [summary, setSummary] = useState({
    totalBookings: 0,
    paidBookings: 0,
    cancelledBookings: 0,
    totalRevenue: 0,
    totalCommission: 0,
    totalOwnerPayout: 0,
  });

  useEffect(() => {
    const loadBookings = async () => {
      try {
        const res = await fetch("/api/admin/bookings");
        if (!res.ok) return;
        const data = await res.json();
        setBookings(data.bookings || []);
        setSummary(data.summary || summary);
      } catch (e) {
        console.error("Failed to load bookings", e);
      }
    };
    loadBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetails = (booking) => {
    setSelectedBooking(booking);
    setShowDetails(true);
  };

  return (
    <div>
      <h1 className="text-3xl font-bold text-navy mb-8">Booking Details</h1>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1200px]">
          <thead className="bg-navy text-white">
            <tr>
              <th className="px-4 py-4 text-left font-semibold">Booking ID</th>
              <th className="px-4 py-4 text-left font-semibold">Ground</th>
              <th className="px-4 py-4 text-left font-semibold">Player</th>
              <th className="px-4 py-4 text-left font-semibold">Owner</th>
              <th className="px-4 py-4 text-left font-semibold">Date</th>
              <th className="px-4 py-4 text-left font-semibold">Slots</th>
              <th className="px-4 py-4 text-right font-semibold">Total</th>
              <th className="px-4 py-4 text-right font-semibold">Commission</th>
              <th className="px-4 py-4 text-right font-semibold">Owner Payout</th>
              <th className="px-4 py-4 text-center font-semibold">Payment</th>
              <th className="px-4 py-4 text-center font-semibold">Status</th>
              <th className="px-4 py-4 text-center font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-6 py-8 text-center text-gray-500">
                  No bookings found
                </td>
              </tr>
            ) : (
              bookings.map((booking) => (
                <tr key={booking.id} className="border-b hover:bg-muted-gray">
                  <td className="px-4 py-4 font-mono text-sm text-navy">
                    #{booking.bookingId}
                  </td>
                  <td className="px-4 py-4 font-semibold text-navy max-w-[160px] whitespace-normal break-words">
                    {booking.groundName}
                  </td>
                  <td className="px-4 py-4 max-w-[180px]">
                    <p className="font-medium text-navy">{booking.playerName}</p>
                    <p className="text-xs text-gray-500 break-all">{booking.playerEmail}</p>
                  </td>
                  <td className="px-4 py-4 max-w-[180px]">
                    <p className="font-medium text-navy">{booking.ownerName}</p>
                    <p className="text-xs text-gray-500 break-all">{booking.ownerEmail}</p>
                  </td>
                  <td className="px-4 py-4 text-gray-600 whitespace-nowrap">
                    {booking.bookingDate}
                  </td>
                  <td className="px-4 py-4 text-sm text-gray-600 max-w-[200px] whitespace-normal break-words">
                    {booking.slotsSummary}
                  </td>
                  <td className="px-4 py-4 text-right font-semibold text-navy whitespace-nowrap">
                    {formatPKR(booking.totalPrice)}
                  </td>
                  <td className="px-4 py-4 text-right font-semibold text-orange whitespace-nowrap">
                    {formatPKR(booking.platformFee)}
                  </td>
                  <td className="px-4 py-4 text-right font-semibold text-accent-green whitespace-nowrap">
                    {formatPKR(booking.ownerPayout)}
                  </td>
                  <td className="px-4 py-4 text-center">
                    <Badge className={statusBadgeClass(booking.paymentStatus)}>
                      {booking.paymentStatus}
                    </Badge>
                    <p className="mt-1 text-[10px] text-gray-500">{booking.paymentMethod}</p>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <Badge className={bookingStatusBadgeClass(booking.bookingStatus)}>
                      {booking.bookingStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDetails(booking)}
                      className="text-accent-blue hover:text-accent-blue hover:bg-accent-blue/10"
                    >
                      <Eye size={16} />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Transaction Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Bookings</p>
              <p className="text-2xl font-bold text-navy">{summary.totalBookings}</p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Paid (Stripe)</p>
              <p className="text-2xl font-bold text-accent-green">{summary.paidBookings}</p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Cancelled</p>
              <p className="text-2xl font-bold text-red-600">{summary.cancelledBookings}</p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Total Revenue</p>
              <p className="text-xl font-bold text-navy">{formatPKR(summary.totalRevenue)}</p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Platform Commission</p>
              <p className="text-xl font-bold text-orange">{formatPKR(summary.totalCommission)}</p>
            </div>
            <div className="bg-muted-gray p-4 rounded-lg text-center">
              <p className="text-gray-600 text-sm">Owner Payouts</p>
              <p className="text-xl font-bold text-accent-green">{formatPKR(summary.totalOwnerPayout)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {showDetails && selectedBooking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>Transaction Details — #{selectedBooking.bookingId}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-navy mb-2">Booking Information</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Ground</p>
                    <p className="font-semibold text-navy">{selectedBooking.groundName}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Booking Date</p>
                    <p className="font-semibold text-navy">{selectedBooking.bookingDate}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Booking Status</p>
                    <Badge className={bookingStatusBadgeClass(selectedBooking.bookingStatus)}>
                      {selectedBooking.bookingStatus}
                    </Badge>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Transaction Date</p>
                    <p className="font-semibold text-navy">
                      {selectedBooking.transactionDate} at {selectedBooking.transactionTime}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">Participants</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Player</p>
                    <p className="font-semibold text-navy">{selectedBooking.playerName}</p>
                    <p className="text-gray-500 break-all">{selectedBooking.playerEmail}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Owner</p>
                    <p className="font-semibold text-navy">{selectedBooking.ownerName}</p>
                    <p className="text-gray-500 break-all">{selectedBooking.ownerEmail}</p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">Time Slots</h4>
                <div className="space-y-2">
                  {selectedBooking.slots?.length > 0 ? (
                    selectedBooking.slots.map((slot, index) => (
                      <div key={index} className="bg-muted-gray p-3 rounded text-sm">
                        Court {slot.court}: {slot.startTime} – {slot.endTime}
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-sm">No slot details</p>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">Payment & Transaction</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Total Amount</p>
                    <p className="font-semibold text-navy">{formatPKR(selectedBooking.totalPrice)}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Platform Commission (10%)</p>
                    <p className="font-semibold text-orange">{formatPKR(selectedBooking.platformFee)}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Owner Payout (90%)</p>
                    <p className="font-semibold text-accent-green">{formatPKR(selectedBooking.ownerPayout)}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Payment Method</p>
                    <p className="font-semibold text-navy">{selectedBooking.paymentMethod}</p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Payment Status</p>
                    <Badge className={statusBadgeClass(selectedBooking.paymentStatus)}>
                      {selectedBooking.paymentStatus}
                    </Badge>
                  </div>
                  <div className="bg-muted-gray p-3 rounded col-span-2">
                    <p className="text-gray-600">Transaction ID (Stripe Payment Intent)</p>
                    <p className="font-mono text-xs text-navy break-all">
                      {selectedBooking.transactionId || "Not available (manual booking)"}
                    </p>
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
