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
import { Eye, Check, X, FileText } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast";
import { adminFetchOptions } from "@/lib/api-no-store";
import { authFetch } from "@/lib/api-client";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { isPdfSource } from "@/lib/file-utils";

function isDisplayableImage(src) {
  return (
    typeof src === "string" &&
    (src.startsWith("data:image") ||
      src.startsWith("http") ||
      src.startsWith("/"))
  );
}

function DocumentPreview({ dataUrl, label, onImageClick }) {
  if (!dataUrl) {
    return (
      <div className="h-40 rounded-lg border bg-muted-gray flex items-center justify-center text-gray-400 text-sm">
        Not uploaded
      </div>
    );
  }

  // Data URL (legacy) or a signed Storage URL ending in .pdf
  if (isPdfSource(dataUrl)) {
    return (
      <a
        href={dataUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="h-40 rounded-lg border bg-muted-gray flex flex-col items-center justify-center gap-2 text-navy hover:bg-gray-100 transition-colors"
      >
        <FileText size={32} className="text-orange" />
        <span className="text-sm font-medium">{label} (PDF)</span>
        <span className="text-xs text-gray-500">Click to open</span>
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onImageClick?.({ src: dataUrl, alt: label })}
      className="group relative h-40 w-full overflow-hidden rounded-lg border cursor-zoom-in"
      aria-label={`Enlarge ${label}`}
    >
      <img
        src={dataUrl}
        alt={label}
        className="h-full w-full object-cover transition-transform group-hover:scale-105"
      />
      <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-xs font-medium text-white opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
        Click to enlarge
      </span>
    </button>
  );
}

function ImageLightbox({ image, onClose }) {
  if (!image?.src) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Enlarged image preview"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
        aria-label="Close enlarged image"
      >
        <X size={24} />
      </button>
      <img
        src={image.src}
        alt={image.alt || "Enlarged preview"}
        className="max-h-[90vh] max-w-full object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      {image.alt && (
        <p className="absolute bottom-4 left-1/2 max-w-[90vw] -translate-x-1/2 rounded-lg bg-black/50 px-4 py-2 text-center text-sm text-white">
          {image.alt}
        </p>
      )}
    </div>
  );
}

/**
 * @typedef {Object} PendingGround
 * @property {string} id
 * @property {string} name
 * @property {string} owner
 * @property {string} ownerEmail
 * @property {string} location
 * @property {string} sportType
 * @property {number} courts
 * @property {number} pricePerHour
 * @property {string} submittedDate
 * @property {string[]} images
 * @property {string} businessRegistrationCertificate
 * @property {string} utilityBillCopy
 */

export function PendingGrounds() {
  const [selectedGround, setSelectedGround] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState(null);
  const [pendingGrounds, setPendingGrounds] = useState([]);

  const closeDetails = () => {
    setShowDetails(false);
    setEnlargedImage(null);
  };

  useEffect(() => {
    const loadPending = async () => {
      try {
        const res = await authFetch("/api/admin/grounds/pending", adminFetchOptions);
        if (!res.ok) return;
        const data = await res.json();
        setPendingGrounds(data.grounds || []);
      } catch (e) {
        console.error("Failed to load pending grounds", e);
      }
    };
    loadPending();
  }, []);

  const handleApprove = async (groundId) => {
    try {
      const res = await authFetch("/api/grounds", {
        method: "PUT",
        body: JSON.stringify({ id: groundId, isActive: true }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showError(data.message || "Failed to approve ground");
        return;
      }
      setPendingGrounds((prev) => prev.filter((g) => g.id !== groundId));
      showSuccess("Ground approved");
    } catch (e) {
      console.error("Failed to approve ground", e);
      showError("Failed to approve ground. Please try again.");
    }
  };

  const handleReject = async (groundId) => {
    try {
      const res = await authFetch(`/api/grounds?id=${groundId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showError(data.message || "Failed to reject ground");
        return;
      }
      setPendingGrounds((prev) => prev.filter((g) => g.id !== groundId));
      showSuccess("Ground rejected");
    } catch (e) {
      console.error("Failed to reject ground", e);
      showError("Failed to reject ground. Please try again.");
    }
  };

  const formatPKR = (amount) => {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div>
      <AdminPageHeader
        title="Pending Grounds Verification"
        description="Review submitted grounds, verify documents, and approve or reject listings."
        icon={Eye}
      />

      <div className="grid gap-5">
        {pendingGrounds.length > 0 ? (
          pendingGrounds.map((ground) => (
            <Card
              key={ground.id}
              className="overflow-hidden border-gray-200/80 bg-white shadow-sm transition-all duration-200 hover:border-orange/25 hover:shadow-md"
            >
              <CardContent className="p-5 sm:p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-navy mb-2">
                      {ground.name}
                    </h3>
                    <p className="text-gray-600 mb-3">{ground.location}</p>

                    <div className="flex flex-wrap gap-3 mb-4">
                      <Badge
                        variant="outline"
                        className="bg-accent-blue/10 text-accent-blue border-accent-blue"
                      >
                        {ground.sportType}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="bg-accent-green/10 text-accent-green border-accent-green"
                      >
                        {ground.courts} Courts
                      </Badge>
                      <Badge
                        variant="outline"
                        className="bg-orange/10 text-orange border-orange"
                      >
                        {formatPKR(ground.pricePerHour)}/hour
                      </Badge>
                    </div>
                  </div>

                  <Badge className="bg-orange text-white">Pending</Badge>
                </div>

                <div className="mb-4 rounded-xl border border-gray-100 bg-muted-gray/50 p-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Owner Name</p>
                      <p className="font-semibold text-navy">{ground.owner}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Email</p>
                      <p className="font-semibold text-navy">
                        {ground.ownerEmail}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">Submission Date</p>
                      <p className="font-semibold text-navy">
                        {ground.submittedDate}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">Images</p>
                      <p className="font-semibold text-navy">
                        {ground.images.length} uploaded
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">Business Certificate</p>
                      <p className="font-semibold text-navy">
                        {ground.businessRegistrationCertificate ? "Uploaded" : "Missing"}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">Utility Bill</p>
                      <p className="font-semibold text-navy">
                        {ground.utilityBillCopy ? "Uploaded" : "Missing"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    onClick={() => {
                      setSelectedGround(ground);
                      setShowDetails(true);
                    }}
                    variant="outline"
                    className="flex-1 border-2 border-[#2d9cdb] bg-white text-[#2d9cdb] font-semibold shadow-sm transition-colors hover:bg-[#2d9cdb] hover:text-white"
                  >
                    <Eye size={16} className="mr-2" />
                    View Details
                  </Button>
                  <Button
                    onClick={() => handleApprove(ground.id)}
                    variant="outline"
                    className="flex-1 border-2 border-[#27ae60] bg-white text-[#27ae60] font-semibold shadow-sm transition-colors hover:bg-[#27ae60] hover:text-white"
                  >
                    <Check size={16} className="mr-2" />
                    Approve
                  </Button>
                  <Button
                    onClick={() => handleReject(ground.id)}
                    variant="outline"
                    className="flex-1 border-2 border-red-600 bg-white text-red-600 font-semibold shadow-sm transition-colors hover:bg-red-600 hover:text-white"
                  >
                    <X size={16} className="mr-2" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card className="overflow-hidden border-gray-200/80 bg-white shadow-sm">
            <CardContent className="p-0">
              <AdminEmptyState
                icon={Check}
                title="No pending grounds to verify"
                description="All submitted grounds have been reviewed. New submissions will appear here."
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Ground Details Modal */}
      {showDetails && selectedGround && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 backdrop-blur-[2px]">
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border-gray-200/80 shadow-2xl">
            <CardHeader>
              <CardTitle>{selectedGround.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-navy mb-2">Location</h4>
                <p className="text-gray-600">{selectedGround.location}</p>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">Owner Details</h4>
                <p className="text-gray-600">Name: {selectedGround.owner}</p>
                <p className="text-gray-600">
                  Email: {selectedGround.ownerEmail}
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">
                  Facility Information
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Sport Type</p>
                    <p className="font-semibold text-navy">
                      {selectedGround.sportType}
                    </p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Number of Courts</p>
                    <p className="font-semibold text-navy">
                      {selectedGround.courts}
                    </p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Price Per Hour</p>
                    <p className="font-semibold text-navy">
                      {formatPKR(selectedGround.pricePerHour)}
                    </p>
                  </div>
                  <div className="bg-muted-gray p-3 rounded">
                    <p className="text-gray-600">Submitted Date</p>
                    <p className="font-semibold text-navy">
                      {selectedGround.submittedDate}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">Verification Documents</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Business Registration Certificate</p>
                    <DocumentPreview
                      dataUrl={selectedGround.businessRegistrationCertificate}
                      label="Business Registration Certificate"
                      onImageClick={setEnlargedImage}
                    />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Utility Bill (Location Proof)</p>
                    <DocumentPreview
                      dataUrl={selectedGround.utilityBillCopy}
                      label="Utility Bill"
                      onImageClick={setEnlargedImage}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-navy mb-2">
                  Ground Images ({selectedGround.images.length})
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {selectedGround.images.map((image, index) => (
                    <div key={index} className="bg-muted-gray h-40 rounded-lg overflow-hidden">
                      {isDisplayableImage(image) ? (
                        <button
                          type="button"
                          onClick={() =>
                            setEnlargedImage({
                              src: image,
                              alt: `${selectedGround.name} — Image ${index + 1}`,
                            })
                          }
                          className="group relative h-full w-full cursor-zoom-in"
                          aria-label={`Enlarge ground image ${index + 1}`}
                        >
                          <img
                            src={image}
                            alt={`Ground ${index + 1}`}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-xs font-medium text-white opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
                            Click to enlarge
                          </span>
                        </button>
                      ) : (
                        <div className="h-full flex items-center justify-center text-gray-400 text-sm px-2 text-center">
                          {image}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-4 sm:flex-row">
                <Button
                  onClick={closeDetails}
                  variant="outline"
                  className="flex-1 border-2 border-gray-300 bg-white text-navy font-semibold shadow-sm transition-colors hover:bg-gray-50"
                >
                  Close
                </Button>
                <Button
                  onClick={() => {
                    handleApprove(selectedGround.id);
                    closeDetails();
                  }}
                  variant="outline"
                  className="flex-1 border-2 border-[#27ae60] bg-white text-[#27ae60] font-semibold shadow-sm transition-colors hover:bg-[#27ae60] hover:text-white"
                >
                  <Check size={16} className="mr-2" />
                  Approve Ground
                </Button>
                <Button
                  onClick={() => {
                    handleReject(selectedGround.id);
                    closeDetails();
                  }}
                  variant="outline"
                  className="flex-1 border-2 border-red-600 bg-white text-red-600 font-semibold shadow-sm transition-colors hover:bg-red-600 hover:text-white"
                >
                  <X size={16} className="mr-2" />
                  Reject Ground
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <ImageLightbox image={enlargedImage} onClose={() => setEnlargedImage(null)} />
    </div>
  );
}
