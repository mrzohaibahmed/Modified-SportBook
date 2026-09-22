"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarCheck,
  Eye,
  X,
  MapPin,
  User,
  Building2,
  Clock,
  CreditCard,
  FileText,
  RotateCcw,
  Search,
} from "lucide-react";
import { formatPKR } from "@/lib/currency";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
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
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const filterFieldClass =
  "h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-navy shadow-sm transition-[border-color,box-shadow] duration-200 placeholder:text-gray-400 focus-visible:border-orange focus-visible:ring-2 focus-visible:ring-orange/25 focus-visible:outline-none";

const filterSelectTriggerClass = cn(
  filterFieldClass,
  "min-w-0 flex w-full justify-between gap-2 font-normal data-[placeholder]:text-gray-400 [&>span]:truncate"
);

const filterLabelClass = "text-xs font-medium text-gray-600";

const EMPTY_FILTERS = {
  bookingId: "",
  playerName: "",
  groundName: "",
  status: "all",
  fromDate: "",
  toDate: "",
};

function statusBadgeClass(status) {
  switch (status) {
    case "paid":
    case "confirmed":
    case "completed":
      return "bg-emerald-600 text-white hover:bg-emerald-600";
    case "cancelled":
      return "bg-red-600 text-white hover:bg-red-600";
    case "pending":
      return "bg-amber-500 text-white hover:bg-amber-500";
    default:
      return "bg-gray-400 text-white hover:bg-gray-400";
  }
}

function bookingStatusBadgeClass(status) {
  switch (status) {
    case "confirmed":
      return "bg-emerald-600 text-white hover:bg-emerald-600";
    case "completed":
      return "bg-accent-blue text-white hover:bg-accent-blue";
    case "cancelled":
      return "bg-red-600 text-white hover:bg-red-600";
    case "pending":
      return "bg-amber-500 text-white hover:bg-amber-500";
    default:
      return "bg-gray-400 text-white hover:bg-gray-400";
  }
}

function filterBookings(bookings, filters) {
  return bookings.filter((booking) => {
    const bookingIdQuery = filters.bookingId.trim().toLowerCase();
    const playerQuery = filters.playerName.trim().toLowerCase();
    const groundQuery = filters.groundName.trim().toLowerCase();

    if (bookingIdQuery) {
      const id = String(booking.bookingId || "").toLowerCase();
      if (!id.includes(bookingIdQuery.replace("#", ""))) return false;
    }

    if (playerQuery) {
      const name = String(booking.playerName || "").toLowerCase();
      if (!name.includes(playerQuery)) return false;
    }

    if (groundQuery) {
      const ground = String(booking.groundName || "").toLowerCase();
      if (!ground.includes(groundQuery)) return false;
    }

    if (filters.status !== "all") {
      if (String(booking.bookingStatus || "").toLowerCase() !== filters.status) {
        return false;
      }
    }

    const bookingDate = String(booking.bookingDate || "");

    if (filters.fromDate && bookingDate < filters.fromDate) return false;
    if (filters.toDate && bookingDate > filters.toDate) return false;

    return true;
  });
}

function ModalSection({ icon: Icon, title, children, className }) {
  return (
    <section
      className={cn(
        "rounded-xl border border-gray-200/80 bg-white p-4 shadow-sm",
        className
      )}
    >
      <div className="mb-3 flex items-center gap-2 border-b border-gray-100 pb-3">
        <div className="flex size-8 items-center justify-center rounded-lg bg-navy/5 text-navy">
          <Icon className="size-4" aria-hidden />
        </div>
        <h4 className="text-sm font-semibold text-navy">{title}</h4>
      </div>
      {children}
    </section>
  );
}

function DetailField({ label, value, className, mono }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 text-sm font-medium text-navy break-words",
          mono && "font-mono text-xs"
        )}
      >
        {value || "—"}
      </p>
    </div>
  );
}

export function BookingDetails() {
  const [bookings, setBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const loadBookings = async () => {
      try {
        const res = await authFetch("/api/admin/bookings", adminFetchOptions);
        if (!res.ok) return;
        const data = await res.json();
        setBookings(data.bookings || []);
      } catch (e) {
        console.error("Failed to load bookings", e);
      }
    };
    loadBookings();
  }, []);

  const filteredBookings = useMemo(
    () => filterBookings(bookings, appliedFilters),
    [bookings, appliedFilters]
  );

  const pagination = useMemo(
    () => paginateItems(filteredBookings, currentPage, pageSize),
    [filteredBookings, currentPage, pageSize]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedFilters, pageSize]);

  const openDetails = (booking) => {
    setSelectedBooking(booking);
    setShowDetails(true);
  };

  const closeDetails = () => {
    setShowDetails(false);
    setSelectedBooking(null);
  };

  const handleFilterChange = (field, value) => {
    setDraftFilters((prev) => ({ ...prev, [field]: value }));
  };

  const applyFilters = () => {
    setAppliedFilters({ ...draftFilters });
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setCurrentPage(1);
  };

  return (
    <div>
      <AdminPageHeader
        title="Booking Details"
        description="Review platform bookings, payment status, and transaction summaries."
        icon={CalendarCheck}
      />

      <Card className="mb-6 overflow-hidden border-gray-200/80 bg-white shadow-sm">
        <CardHeader className="flex flex-col gap-2 space-y-0 border-b border-gray-100 bg-muted-gray/40 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3">
          <CardTitle className="text-base font-semibold text-navy">
            Filter Bookings
          </CardTitle>
          <div
            className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end"
            role="group"
            aria-label="Filter actions"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="h-9 gap-1.5 border-gray-200 bg-white text-navy shadow-sm hover:bg-gray-50"
            >
              <RotateCcw className="size-3.5 sm:size-4" aria-hidden />
              Reset Filters
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={applyFilters}
              className="h-9 gap-1.5 bg-orange text-white shadow-sm hover:bg-orange/90"
            >
              <Search className="size-3.5 sm:size-4" aria-hidden />
              Search
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-3 pt-2.5 sm:px-5">
          <div
            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
            role="search"
            aria-label="Filter bookings"
          >
            <div className="min-w-0 space-y-1">
              <Label htmlFor="filter-booking-id" className={filterLabelClass}>
                Booking ID
              </Label>
              <Input
                id="filter-booking-id"
                value={draftFilters.bookingId}
                onChange={(e) => handleFilterChange("bookingId", e.target.value)}
                placeholder="Search booking ID…"
                className={filterFieldClass}
              />
            </div>

            <div className="min-w-0 space-y-1">
              <Label htmlFor="filter-player-name" className={filterLabelClass}>
                Player Name
              </Label>
              <Input
                id="filter-player-name"
                value={draftFilters.playerName}
                onChange={(e) => handleFilterChange("playerName", e.target.value)}
                placeholder="Search player name…"
                className={filterFieldClass}
              />
            </div>

            <div className="min-w-0 space-y-1">
              <Label htmlFor="filter-ground-name" className={filterLabelClass}>
                Ground Name
              </Label>
              <Input
                id="filter-ground-name"
                value={draftFilters.groundName}
                onChange={(e) => handleFilterChange("groundName", e.target.value)}
                placeholder="Search ground name…"
                className={filterFieldClass}
              />
            </div>

            <div className="min-w-0 space-y-1">
              <Label htmlFor="filter-status" className={filterLabelClass}>
                Booking Status
              </Label>
              <Select
                value={draftFilters.status}
                onValueChange={(value) => handleFilterChange("status", value)}
              >
                <SelectTrigger id="filter-status" className={filterSelectTriggerClass}>
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-end gap-x-4 gap-y-2 border-t border-gray-100 pt-2.5">
            <p className="w-full pb-0.5 text-xs font-semibold uppercase tracking-wide text-navy/70 sm:w-auto sm:pb-2">
              Date Range
            </p>
            <div className="space-y-1">
              <Label htmlFor="filter-from-date" className={filterLabelClass}>
                From
              </Label>
              <Input
                id="filter-from-date"
                type="date"
                value={draftFilters.fromDate}
                onChange={(e) => handleFilterChange("fromDate", e.target.value)}
                className={cn(filterFieldClass, "w-[9.75rem]")}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="filter-to-date" className={filterLabelClass}>
                To
              </Label>
              <Input
                id="filter-to-date"
                type="date"
                value={draftFilters.toDate}
                onChange={(e) => handleFilterChange("toDate", e.target.value)}
                className={cn(filterFieldClass, "w-[9.75rem]")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <AdminTableWrapper>
        <AdminTable>
          <AdminTableHead>
            <AdminTableHeaderRow>
              <AdminTableHeaderCell>Booking ID</AdminTableHeaderCell>
              <AdminTableHeaderCell>Ground Name</AdminTableHeaderCell>
              <AdminTableHeaderCell>Player Name</AdminTableHeaderCell>
              <AdminTableHeaderCell>Booking Date</AdminTableHeaderCell>
              <AdminTableHeaderCell align="right">Total Amount</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Status</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Action</AdminTableHeaderCell>
            </AdminTableHeaderRow>
          </AdminTableHead>
          <AdminTableBody>
            {filteredBookings.length === 0 ? (
              <AdminTableRow>
                <AdminTableCell colSpan={7} className="p-0">
                  <AdminEmptyState
                    icon={CalendarCheck}
                    title={bookings.length === 0 ? "No bookings found" : "No matching bookings"}
                    description={
                      bookings.length === 0
                        ? "Bookings will appear here once players start reserving grounds on the platform."
                        : "Try adjusting your filters or reset them to see all bookings."
                    }
                  />
                </AdminTableCell>
              </AdminTableRow>
            ) : (
              pagination.paginatedItems.map((booking) => (
                <AdminTableRow key={booking.id}>
                  <AdminTableCell className="font-mono text-xs font-semibold text-navy">
                    #{booking.bookingId}
                  </AdminTableCell>
                  <AdminTableCell className="max-w-[180px] font-medium text-navy">
                    <span className="line-clamp-2">{booking.groundName}</span>
                  </AdminTableCell>
                  <AdminTableCell className="font-medium text-navy">
                    {booking.playerName}
                  </AdminTableCell>
                  <AdminTableCell className="whitespace-nowrap text-gray-600">
                    {booking.bookingDate}
                  </AdminTableCell>
                  <AdminTableCell align="right" className="font-semibold text-navy">
                    {formatPKR(booking.totalPrice)}
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Badge className={bookingStatusBadgeClass(booking.bookingStatus)}>
                      {booking.bookingStatus}
                    </Badge>
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDetails(booking)}
                      className="h-8 gap-1.5 border-gray-200 bg-white text-accent-blue shadow-sm transition-all hover:border-accent-blue/30 hover:bg-accent-blue/5 hover:text-accent-blue"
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

      {showDetails && selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 backdrop-blur-[2px]"
          onClick={closeDetails}
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-detail-title"
        >
          <div
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 bg-gradient-to-r from-navy/[0.03] to-orange/[0.04] px-6 py-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-orange">
                  Booking Details
                </p>
                <h2
                  id="booking-detail-title"
                  className="mt-1 text-xl font-bold text-navy"
                >
                  #{selectedBooking.bookingId}
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge className={bookingStatusBadgeClass(selectedBooking.bookingStatus)}>
                    {selectedBooking.bookingStatus}
                  </Badge>
                  <Badge className={statusBadgeClass(selectedBooking.paymentStatus)}>
                    Payment: {selectedBooking.paymentStatus}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-navy"
                aria-label="Close booking details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-6 py-5">
              <ModalSection icon={FileText} title="Booking Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="Booking ID" value={`#${selectedBooking.bookingId}`} mono />
                  <DetailField label="Booking Date" value={selectedBooking.bookingDate} />
                  <DetailField
                    label="Booking Creation Date"
                    value={
                      selectedBooking.transactionDate !== "—"
                        ? `${selectedBooking.transactionDate}${selectedBooking.transactionTime !== "—" ? ` at ${selectedBooking.transactionTime}` : ""}`
                        : "—"
                    }
                  />
                  <DetailField label="Booking Status" value={selectedBooking.bookingStatus} />
                </div>
              </ModalSection>

              <ModalSection icon={MapPin} title="Ground Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="Ground Name" value={selectedBooking.groundName} />
                  <DetailField label="Ground Type" value="Not available" />
                  <DetailField label="Ground Location" value="Not available" className="sm:col-span-2" />
                </div>
              </ModalSection>

              <ModalSection icon={User} title="Player Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="Player Name" value={selectedBooking.playerName} />
                  <DetailField label="Player Email" value={selectedBooking.playerEmail} />
                  <DetailField label="Player Contact Number" value="Not available" className="sm:col-span-2" />
                </div>
              </ModalSection>

              <ModalSection icon={Building2} title="Owner Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="Owner Name" value={selectedBooking.ownerName} />
                  <DetailField label="Owner Email" value={selectedBooking.ownerEmail} />
                </div>
              </ModalSection>

              <ModalSection icon={Clock} title="Slot Information">
                {selectedBooking.slots?.length > 0 ? (
                  <div className="space-y-2">
                    {selectedBooking.slots.map((slot, index) => (
                      <div
                        key={index}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 bg-muted-gray/50 px-4 py-3 text-sm"
                      >
                        <span className="font-medium text-navy">
                          Court {slot.court}
                        </span>
                        <span className="text-gray-600">
                          {slot.startTime} – {slot.endTime}
                        </span>
                      </div>
                    ))}
                    {selectedBooking.slotsSummary && (
                      <p className="pt-1 text-xs text-gray-500">
                        Summary: {selectedBooking.slotsSummary}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No slot details available</p>
                )}
              </ModalSection>

              <ModalSection icon={CreditCard} title="Payment Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="Total Amount" value={formatPKR(selectedBooking.totalPrice)} />
                  <DetailField label="Platform Commission (10%)" value={formatPKR(selectedBooking.platformFee)} />
                  <DetailField label="Owner Payout (90%)" value={formatPKR(selectedBooking.ownerPayout)} />
                  <DetailField label="Payment Status" value={selectedBooking.paymentStatus} />
                  <DetailField label="Payment Method" value={selectedBooking.paymentMethod} />
                  <DetailField
                    label="Transaction ID"
                    value={selectedBooking.transactionId || "Not available (manual booking)"}
                    mono
                    className="sm:col-span-2"
                  />
                </div>
              </ModalSection>
            </div>

            <div className="border-t border-gray-100 bg-gray-50/80 px-6 py-4">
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
