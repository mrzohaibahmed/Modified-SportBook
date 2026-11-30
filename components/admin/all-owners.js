"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Building2, Eye, X } from "lucide-react";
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
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";
import { SuspendUserButton } from "@/components/admin/suspend-user-button";

export function AllOwners() {
  const [owners, setOwners] = useState([]);
  const [selectedOwner, setSelectedOwner] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [summary, setSummary] = useState({
    totalOwners: 0,
    activeOwners: 0,
    totalGrounds: 0,
    totalBookings: 0,
  });

  useEffect(() => {
    const loadOwners = async () => {
      try {
        const res = await authFetch("/api/admin/owners", adminFetchOptions);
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

  const pagination = useMemo(
    () => paginateItems(owners, currentPage, pageSize),
    [owners, currentPage, pageSize]
  );

  const openOwnerDetails = (owner) => {
    setSelectedOwner(owner);
    setShowDetails(true);
  };

  const closeDetails = () => {
    setShowDetails(false);
    setSelectedOwner(null);
  };

  return (
    <div>
      <AdminPageHeader
        title="All Registered Owners"
        description="Manage ground owners, verify activity, and review CNIC documents."
        icon={Building2}
      />

      <AdminSummaryStats
        title="Owner Statistics"
        items={[
          { label: "Total Owners", value: summary.totalOwners, color: "text-navy" },
          { label: "Active Owners", value: summary.activeOwners, color: "text-accent-green" },
          { label: "Total Grounds", value: summary.totalGrounds, color: "text-accent-blue" },
          { label: "Total Bookings", value: summary.totalBookings, color: "text-orange" },
        ]}
      />

      <AdminTableWrapper>
        <AdminTable>
          <AdminTableHead>
            <AdminTableHeaderRow>
              <AdminTableHeaderCell>Name</AdminTableHeaderCell>
              <AdminTableHeaderCell>Email</AdminTableHeaderCell>
              <AdminTableHeaderCell>CNIC</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Grounds</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Total Bookings</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Status</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Action</AdminTableHeaderCell>
            </AdminTableHeaderRow>
          </AdminTableHead>
          <AdminTableBody>
            {owners.length === 0 ? (
              <AdminTableRow>
                <AdminTableCell colSpan={7} className="p-0">
                  <AdminEmptyState
                    icon={Building2}
                    title="No owners registered yet"
                    description="Ground owner accounts will appear here once they sign up on the platform."
                  />
                </AdminTableCell>
              </AdminTableRow>
            ) : (
              pagination.paginatedItems.map((owner) => (
                <AdminTableRow key={owner.id}>
                  <AdminTableCell className="font-semibold text-navy">
                    {owner.name}
                  </AdminTableCell>
                  <AdminTableCell className="max-w-[280px] break-words text-gray-600">
                    {owner.email}
                  </AdminTableCell>
                  <AdminTableCell className="text-gray-600">
                    {owner.cnic || "—"}
                  </AdminTableCell>
                  <AdminTableCell align="center" className="font-semibold text-navy">
                    {owner.groundsCount}
                  </AdminTableCell>
                  <AdminTableCell align="center" className="font-semibold text-orange">
                    {owner.totalBookings}
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Badge
                      className={
                        owner.status === "active"
                          ? "bg-emerald-600 text-white hover:bg-emerald-600"
                          : "bg-gray-400 text-white hover:bg-gray-400"
                      }
                    >
                      {owner.status}
                    </Badge>
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openOwnerDetails(owner)}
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

      {showDetails && selectedOwner && (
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
                  Owner Profile
                </p>
                <h2 className="mt-1 text-xl font-bold text-navy">{selectedOwner.name}</h2>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-navy"
                aria-label="Close owner details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto px-6 py-5">
              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Owner Information</h4>
                <div className="space-y-2 text-sm">
                  <p><span className="text-gray-500">Email:</span>{" "}<span className="text-navy">{selectedOwner.email}</span></p>
                  <p><span className="text-gray-500">CNIC:</span>{" "}<span className="text-navy">{selectedOwner.cnic || "Not provided"}</span></p>
                  <p><span className="text-gray-500">Registered:</span>{" "}<span className="text-navy">{selectedOwner.registeredDate || "—"}</span></p>
                </div>
              </section>

              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">Activity</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-muted-gray/60 px-4 py-3">
                    <p className="text-xs text-gray-500">Grounds</p>
                    <p className="text-lg font-bold text-navy">{selectedOwner.groundsCount}</p>
                  </div>
                  <div className="rounded-lg bg-muted-gray/60 px-4 py-3">
                    <p className="text-xs text-gray-500">Total Bookings</p>
                    <p className="text-lg font-bold text-navy">{selectedOwner.totalBookings}</p>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-gray-200/80 p-4">
                <h4 className="mb-3 text-sm font-semibold text-navy">CNIC Documents</h4>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-xs font-medium text-gray-500">Front Side</p>
                    {selectedOwner.cnicFrontImage ? (
                      <img
                        src={selectedOwner.cnicFrontImage}
                        alt={`${selectedOwner.name} CNIC front`}
                        className="h-44 w-full rounded-lg border object-cover"
                      />
                    ) : (
                      <div className="flex h-44 items-center justify-center rounded-lg border bg-muted-gray text-sm text-gray-400">
                        Not uploaded
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-medium text-gray-500">Back Side</p>
                    {selectedOwner.cnicBackImage ? (
                      <img
                        src={selectedOwner.cnicBackImage}
                        alt={`${selectedOwner.name} CNIC back`}
                        className="h-44 w-full rounded-lg border object-cover"
                      />
                    ) : (
                      <div className="flex h-44 items-center justify-center rounded-lg border bg-muted-gray text-sm text-gray-400">
                        Not uploaded
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>

            <div className="space-y-2 border-t border-gray-100 bg-gray-50/80 px-6 py-4">
              <SuspendUserButton
                user={selectedOwner}
                onChange={(status) => {
                  setSelectedOwner((prev) => (prev ? { ...prev, status } : prev))
                  setOwners((prev) => prev.map((item) => (item.id === selectedOwner.id ? { ...item, status } : item)))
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
