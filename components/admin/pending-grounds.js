"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Check, X, AlertCircle } from "lucide-react";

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
 */

export function PendingGrounds() {
  const [selectedGround, setSelectedGround] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  // Mock data - replace with actual API calls
  const pendingGrounds = [
    {
      id: "1",
      name: "Elite Futsal Complex",
      owner: "Ahmed Khan",
      ownerEmail: "ahmed@email.com",
      location: "Karachi, Sindh",
      sportType: "Futsal",
      courts: 3,
      pricePerHour: 2500,
      submittedDate: "2025-01-15",
      images: ["image1.jpg", "image2.jpg"],
    },
    {
      id: "2",
      name: "Metropolitan Badminton Club",
      owner: "Fatima Ali",
      ownerEmail: "fatima@email.com",
      location: "Lahore, Punjab",
      sportType: "Badminton",
      courts: 4,
      pricePerHour: 1800,
      submittedDate: "2025-01-18",
      images: ["image3.jpg"],
    },
    {
      id: "3",
      name: "Green Field Cricket Academy",
      owner: "Muhammad Hassan",
      ownerEmail: "hassan@email.com",
      location: "Islamabad, ICT",
      sportType: "Cricket",
      courts: 2,
      pricePerHour: 3000,
      submittedDate: "2025-01-20",
      images: ["image4.jpg", "image5.jpg", "image6.jpg"],
    },
  ];

  const handleApprove = (groundId) => {
    console.log("Approved ground:", groundId);
    // Add API call to approve ground
  };

  const handleReject = (groundId) => {
    console.log("Rejected ground:", groundId);
    // Add API call to reject ground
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
      <h1 className="text-3xl font-bold text-navy mb-8">
        Pending Grounds Verification
      </h1>

      <div className="grid gap-6">
        {pendingGrounds.length > 0 ? (
          pendingGrounds.map((ground) => (
            <Card
              key={ground.id}
              className="hover:shadow-lg transition-shadow border-orange/20"
            >
              <CardContent className="p-6">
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

                <div className="bg-muted-gray p-4 rounded-lg mb-4">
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
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={() => {
                      setSelectedGround(ground);
                      setShowDetails(true);
                    }}
                    variant="outline"
                    className="flex-1 border-accent-blue text-accent-blue hover:bg-accent-blue/10"
                  >
                    <Eye size={16} className="mr-2" />
                    View Details
                  </Button>
                  <Button
                    onClick={() => handleApprove(ground.id)}
                    className="flex-1 bg-accent-green hover:bg-accent-green/90 text-white"
                  >
                    <Check size={16} className="mr-2" />
                    Approve
                  </Button>
                  <Button
                    onClick={() => handleReject(ground.id)}
                    variant="destructive"
                    className="flex-1"
                  >
                    <X size={16} className="mr-2" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent className="p-8 text-center">
              <AlertCircle size={32} className="mx-auto text-gray-400 mb-3" />
              <p className="text-gray-600">No pending grounds to verify</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Ground Details Modal */}
      {showDetails && selectedGround && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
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
                <h4 className="font-semibold text-navy mb-2">
                  Uploaded Images ({selectedGround.images.length})
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {selectedGround.images.map((image, index) => (
                    <div
                      key={index}
                      className="bg-muted-gray h-40 rounded-lg flex items-center justify-center"
                    >
                      <p className="text-gray-400">{image}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  onClick={() => setShowDetails(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Close
                </Button>
                <Button
                  onClick={() => {
                    handleApprove(selectedGround.id);
                    setShowDetails(false);
                  }}
                  className="flex-1 bg-accent-green hover:bg-accent-green/90 text-white"
                >
                  <Check size={16} className="mr-2" />
                  Approve Ground
                </Button>
                <Button
                  onClick={() => {
                    handleReject(selectedGround.id);
                    setShowDetails(false);
                  }}
                  variant="destructive"
                  className="flex-1"
                >
                  <X size={16} className="mr-2" />
                  Reject Ground
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
