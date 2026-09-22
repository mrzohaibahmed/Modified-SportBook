"use client";

import { useEffect, useRef, useState } from "react";
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CheckCircle2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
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

export function VerifiedGrounds() {
  const [selectedGround, setSelectedGround] = useState(null);
  const [grounds, setGrounds] = useState([]);
  const detailsRef = useRef(null);

  useEffect(() => {
    const loadVerified = async () => {
      try {
        const res = await authFetch("/api/admin/grounds/verified", adminFetchOptions);
        if (!res.ok) return;
        const data = await res.json();
        setGrounds(data.grounds || []);
      } catch (e) {
        console.error("Failed to load verified grounds", e);
      }
    };
    loadVerified();
  }, []);

  useEffect(() => {
    if (!selectedGround) return;
    requestAnimationFrame(() => {
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [selectedGround]);

  const avgPrice =
    grounds.length > 0
      ? Math.round(grounds.reduce((sum, g) => sum + g.price, 0) / grounds.length)
      : 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Verified Grounds"
        description="Active grounds currently available for booking on the platform."
        icon={CheckCircle2}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Verified", value: grounds.length, hint: "Active grounds" },
          { label: "Total Courts", value: grounds.reduce((sum, g) => sum + g.courts, 0), hint: "Across all grounds" },
          { label: "Total Bookings", value: grounds.reduce((sum, g) => sum + g.bookings, 0), hint: "All time" },
          { label: "Avg Price", value: grounds.length ? `PKR ${avgPrice}` : "—", hint: "Per hour" },
        ].map((stat) => (
          <Card
            key={stat.label}
            className="border-gray-200/80 bg-white shadow-sm transition-shadow hover:shadow-md"
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {stat.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-navy">{stat.value}</div>
              <p className="mt-1 text-xs text-gray-500">{stat.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <AdminTableWrapper>
        <AdminTable>
          <AdminTableHead>
            <AdminTableHeaderRow>
              <AdminTableHeaderCell>Ground Name</AdminTableHeaderCell>
              <AdminTableHeaderCell>Owner</AdminTableHeaderCell>
              <AdminTableHeaderCell>Location</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Courts</AdminTableHeaderCell>
              <AdminTableHeaderCell align="right">Price/Hour</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Bookings</AdminTableHeaderCell>
              <AdminTableHeaderCell>Verified Date</AdminTableHeaderCell>
              <AdminTableHeaderCell align="center">Action</AdminTableHeaderCell>
            </AdminTableHeaderRow>
          </AdminTableHead>
          <AdminTableBody>
            {grounds.length === 0 ? (
              <AdminTableRow>
                <AdminTableCell colSpan={8} className="p-0">
                  <AdminEmptyState
                    icon={CheckCircle2}
                    title="No verified grounds yet"
                    description="Approved grounds will appear here once you verify pending submissions."
                  />
                </AdminTableCell>
              </AdminTableRow>
            ) : (
              grounds.map((ground) => (
                <AdminTableRow key={ground.id}>
                  <AdminTableCell className="font-medium text-navy">
                    {ground.name}
                  </AdminTableCell>
                  <AdminTableCell>{ground.owner}</AdminTableCell>
                  <AdminTableCell className="max-w-[200px]">
                    <span className="line-clamp-2 text-gray-600">{ground.address}</span>
                  </AdminTableCell>
                  <AdminTableCell align="center">{ground.courts}</AdminTableCell>
                  <AdminTableCell align="right" className="font-medium text-navy">
                    PKR {ground.price}
                  </AdminTableCell>
                  <AdminTableCell align="center">{ground.bookings}</AdminTableCell>
                  <AdminTableCell className="whitespace-nowrap text-gray-600">
                    {ground.verifiedDate}
                  </AdminTableCell>
                  <AdminTableCell align="center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedGround(ground)}
                      className="h-8 border-orange/30 text-orange shadow-sm hover:bg-orange/5 hover:text-orange"
                    >
                      View Details
                    </Button>
                  </AdminTableCell>
                </AdminTableRow>
              ))
            )}
          </AdminTableBody>
        </AdminTable>
      </AdminTableWrapper>

      {selectedGround && (
        <div ref={detailsRef} className="scroll-mt-6">
          <Card className="overflow-hidden border-orange/30 bg-white shadow-md">
            <CardHeader className="border-b border-orange/10 bg-gradient-to-r from-orange/5 to-transparent">
              <CardTitle className="text-navy">{selectedGround.name}</CardTitle>
              <CardDescription>Ground details and performance metrics</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid gap-6 md:grid-cols-2">
                <section className="rounded-xl border border-gray-100 bg-muted-gray/40 p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy">
                    <MapPin className="size-4 text-orange" aria-hidden />
                    Owner Information
                  </h3>
                  <div className="space-y-2 text-sm">
                    <p>
                      <span className="text-gray-500">Name:</span>{" "}
                      {selectedGround.owner}
                    </p>
                    <p className="break-all">
                      <span className="text-gray-500">Email:</span>{" "}
                      {selectedGround.ownerEmail}
                    </p>
                  </div>
                </section>
                <section className="rounded-xl border border-gray-100 bg-muted-gray/40 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-navy">Facility Details</h3>
                  <div className="space-y-2 text-sm">
                    <p>
                      <span className="text-gray-500">Address:</span>{" "}
                      {selectedGround.address}
                    </p>
                    <p>
                      <span className="text-gray-500">Courts:</span>{" "}
                      {selectedGround.courts}
                    </p>
                    <p>
                      <span className="text-gray-500">Price per Hour:</span> PKR{" "}
                      {selectedGround.price}
                    </p>
                  </div>
                </section>
                <section className="rounded-xl border border-gray-100 bg-muted-gray/40 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-navy">Sports Offered</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedGround.sports.map((sport) => (
                      <span
                        key={sport}
                        className="rounded-full bg-navy/5 px-3 py-1 text-xs font-medium text-navy ring-1 ring-navy/10"
                      >
                        {sport}
                      </span>
                    ))}
                  </div>
                </section>
                <section className="rounded-xl border border-gray-100 bg-muted-gray/40 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-navy">Performance Metrics</h3>
                  <div className="space-y-2 text-sm">
                    <p>
                      <span className="text-gray-500">Total Bookings:</span>{" "}
                      {selectedGround.bookings}
                    </p>
                    <p>
                      <span className="text-gray-500">Verified:</span>{" "}
                      <span className="font-semibold text-accent-green">Yes</span>
                    </p>
                    <p>
                      <span className="text-gray-500">Verified Date:</span>{" "}
                      {selectedGround.verifiedDate}
                    </p>
                  </div>
                </section>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedGround(null)}
                className="mt-6 border-gray-200 text-navy hover:bg-gray-50"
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
