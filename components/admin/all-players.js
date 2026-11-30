"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Eye, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminSummaryStats } from "@/components/admin/admin-summary-stats";
import { AdminPagination } from "@/components/admin/admin-pagination";
import {
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeaderCell,
  AdminTableHeaderRow,
  AdminTableRow,
  AdminTableWrapper,
} from "@/components/admin/admin-data-table";
import { paginateItems } from "@/lib/admin-table-utils";
import { formatPKR } from "@/lib/currency";
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";
import { SuspendUserButton } from "@/components/admin/suspend-user-button";

function getPlayerBookings(allBookings, player) {
  const email = (player.email || "").toLowerCase();
  const name = (player.name || "").toLowerCase();

  return allBookings.filter((booking) => {
    const bookingEmail = (booking.playerEmail || "").toLowerCase();
    const bookingName = (booking.playerName || "").toLowerCase();
    return bookingEmail === email || bookingName === name;
  });
}

export function AllPlayers() {
  const [players, setPlayers] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [summary, setSummary] = useState({
    totalPlayers: 0,
    activePlayers: 0,
    totalBookings: 0,
    avgBookingsPerPlayer: 0,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [playersRes, bookingsRes] = await Promise.all([
          authFetch("/api/admin/players", adminFetchOptions),
          authFetch("/api/admin/bookings", adminFetchOptions),
        ]);

        if (playersRes.ok) {
          const data = await playersRes.json();
          setPlayers(data.players || []);
          setSummary(data.summary || summary);
        }

        if (bookingsRes.ok) {
          const data = await bookingsRes.json();
          setAllBookings(data.bookings || []);
        }
      } catch (e) {
        console.error("Failed to load players", e);
      }
    };
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pagination = useMemo(
    () => paginateItems(players, currentPage, pageSize),
    [players, currentPage, pageSize]
  );

  const openPlayerDetails = (player) => {
    setSelectedPlayer(player);
    setShowDetails(true);
  };

  const closeDetails = () => {
    setShowDetails(false);
    setSelectedPlayer(null);
  };

  const playerBookings = selectedPlayer
    ? getPlayerBookings(allBookings, selectedPlayer)
    : [];

  const totalAmountSpent = playerBookings.reduce(
    (sum, booking) => sum + Number(booking.totalPrice || 0),
    0
  );

  const sortedBookingHistory = [...playerBookings].sort((a, b) =>
    String(b.bookingDate || "").localeCompare(String(a.bookingDate || ""))
  );

  const recentActivity = sortedBookingHistory.slice(0, 5);

  return (
    <div>
      <AdminPageHeader
        title="All Registered Players"
        description="View player activity, booking history, and account status."
        icon={Users}
      />

      <AdminSummaryStats
        title="Player Statistics"
        items={[
          { label: "Total Players", value: summary.totalPlayers, color: "text-navy" },
          { label: "Active Players", value: summary.activePlayers, color: "text-accent-green" },
          { label: "Total Bookings", value: summary.totalBookings, color: "text-accent-blue" },
          { label: "Avg Bookings/Player", value: summary.avgBookingsPerPlayer, color: "text-orange" },
        ]}
      />

      <AdminTableWrapper>
        <AdminTable>
          <AdminTableHead>
            <AdminTableHeaderRow>
              <AdminTableHeaderCell>Name</AdminTableHeaderCell>
              <AdminTableHeaderCell>Email</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Bookings</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Favorites</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Last Booking</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Status</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Action</AdminTableHeaderCell>
            </AdminTableHeaderRow>
          </AdminTableHead>
          <AdminTableBody>
            {players.length === 0 ? (
              <AdminTableRow>
                <AdminTableCell colSpan={7} className="p-0">
                  <AdminEmptyState
                    icon={Users}
                    title="No players registered yet"
                    description="Player accounts will appear here once users sign up on the platform."
                  />
                </AdminTableCell>
              </AdminTableRow>
            ) : (
              pagination.paginatedItems.map((player) => (
                <AdminTableRow key={player.id}>
                  <AdminTableCell className="font-semibold text-navy">
                    {player.name}
                  </AdminTableCell>
                  <AdminTableCell className="max-w-[240px] break-all text-gray-600">
                    {player.email}
                  </AdminTableCell>
                  <AdminTableCell align="center" className="font-semibold text-orange">
                    {player.totalBookings}
                  </AdminTableCell>
                  <AdminTableCell align="center" className="font-semibold text-navy">
                    {player.favoriteGrounds}
                  </AdminTableCell>
                  <AdminTableCell align="center" className="text-gray-600">
                    {player.lastBooking}
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Badge
                      className={
                        player.status === "active"
                          ? "bg-emerald-600 text-white hover:bg-emerald-600"
                          : "bg-gray-400 text-white hover:bg-gray-400"
                      }
                    >
                      {player.status}
                    </Badge>
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openPlayerDetails(player)}
                      className="h-8 gap-1.5 border-gray-200 text-accent-blue shadow-sm hover:border-accent-blue/30 hover:bg-accent-blue/5 hover:text-accent-blue"
                    >
                      <Eye size={14} aria-hidden />
                      View
                    </Button>
                  </AdminTableCell>
                </AdminTableRow>
              ))
            )}
          </AdminTableBody>
        </AdminTable>

        <div className="px-5 pb-4">
          <AdminPagination
            totalItems={pagination.totalItems}
            pageSize={pageSize}
            currentPage={pagination.currentPage}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            totalPages={pagination.totalPages}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </AdminTableWrapper>

      {showDetails && selectedPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 backdrop-blur-[2px]"
          onClick={closeDetails}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 bg-gradient-to-r from-navy/[0.03] to-orange/[0.04] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-orange">
                  Player Profile
                </p>
                <h2 className="mt-1 text-xl font-bold text-navy">{selectedPlayer.name}</h2>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-navy"
                aria-label="Close player details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto px-6 py-5">
              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Player Information</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-gray-500">Full Name</p>
                    <p className="text-sm font-medium text-navy">{selectedPlayer.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Email</p>
                    <p className="break-all text-sm font-medium text-navy">{selectedPlayer.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Phone Number</p>
                    <p className="text-sm font-medium text-navy">
                      {selectedPlayer.phone || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Account Status</p>
                    <Badge
                      className={
                        selectedPlayer.status === "active"
                          ? "mt-1 bg-emerald-600 text-white hover:bg-emerald-600"
                          : "mt-1 bg-gray-400 text-white hover:bg-gray-400"
                      }
                    >
                      {selectedPlayer.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Registration Date</p>
                    <p className="text-sm font-medium text-navy">
                      {selectedPlayer.registeredDate || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Last Booking Date</p>
                    <p className="text-sm font-medium text-navy">
                      {selectedPlayer.lastBooking || "—"}
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Activity Summary</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-muted-gray/60 px-4 py-3">
                    <p className="text-xs text-gray-500">Total Bookings</p>
                    <p className="text-lg font-bold text-navy">{selectedPlayer.totalBookings}</p>
                  </div>
                  <div className="rounded-lg bg-muted-gray/60 px-4 py-3">
                    <p className="text-xs text-gray-500">Total Favorites</p>
                    <p className="text-lg font-bold text-navy">{selectedPlayer.favoriteGrounds}</p>
                  </div>
                  <div className="rounded-lg bg-muted-gray/60 px-4 py-3 sm:col-span-1 col-span-2 sm:col-span-1">
                    <p className="text-xs text-gray-500">Total Amount Spent</p>
                    <p className="text-lg font-bold text-orange">{formatPKR(totalAmountSpent)}</p>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Favorite Grounds</h4>
                {selectedPlayer.favoriteGrounds > 0 ? (
                  <p className="text-sm text-gray-600">
                    This player has saved {selectedPlayer.favoriteGrounds} favorite ground
                    {selectedPlayer.favoriteGrounds === 1 ? "" : "s"}.
                  </p>
                ) : (
                  <p className="text-sm text-gray-500">No favorite grounds yet.</p>
                )}
              </section>

              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Booking History</h4>
                {sortedBookingHistory.length > 0 ? (
                  <div className="space-y-2">
                    {sortedBookingHistory.map((booking) => (
                      <div
                        key={booking.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 bg-muted-gray/50 px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-navy">{booking.groundName}</p>
                          <p className="text-xs text-gray-500">
                            #{booking.bookingId} · {booking.bookingDate}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-navy">{formatPKR(booking.totalPrice)}</p>
                          <Badge className="mt-1 bg-gray-100 text-gray-700 hover:bg-gray-100">
                            {booking.bookingStatus}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No booking history available.</p>
                )}
              </section>

              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Recent Activity</h4>
                {recentActivity.length > 0 ? (
                  <div className="space-y-2">
                    {recentActivity.map((booking) => (
                      <div
                        key={`recent-${booking.id}`}
                        className="rounded-lg bg-muted-gray/50 px-4 py-2.5 text-sm text-gray-600"
                      >
                        Booked <span className="font-medium text-navy">{booking.groundName}</span> on{" "}
                        {booking.bookingDate} for {formatPKR(booking.totalPrice)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No recent activity.</p>
                )}
              </section>
            </div>

            <div className="space-y-2 border-t border-gray-100 bg-gray-50/80 px-6 py-4">
              <SuspendUserButton
                user={selectedPlayer}
                onChange={(status) => {
                  setSelectedPlayer((prev) => (prev ? { ...prev, status } : prev))
                  setPlayers((prev) => prev.map((item) => (item.id === selectedPlayer.id ? { ...item, status } : item)))
                }}
              />
              <Button
                onClick={closeDetails}
                variant="outline"
                className="w-full border-gray-200 bg-white font-semibold text-navy shadow-sm hover:bg-gray-50"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
