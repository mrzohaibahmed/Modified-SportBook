"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../../contexts/auth-context";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { TimeSlotSelector } from "@/components/booking/time-slot-selector";
import { BookingForm } from "@/components/booking/booking-form";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";

export default function BookingPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const params = useParams();
  const groundId = params.groundId;

  // Early returns before any hooks
  if (!user) {
    return null;
  }

  const [ground, setGround] = useState(null);
  const [isLoadingGround, setIsLoadingGround] = useState(true);
  const [selectedDate, setSelectedDate] = useState("");
  const [timeSlots, setTimeSlots] = useState([]);
  const [courts, setCourts] = useState([]);
  const [blockedSlots, setBlockedSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [selectedCourt, setSelectedCourt] = useState(null);
  const [currentStep, setCurrentStep] = useState("date");
  const [bookingId, setBookingId] = useState(null);

  // Load ground from DB
  useEffect(() => {
    const loadGround = async () => {
      try {
        const res = await fetch(`/api/grounds?id=${groundId}`)
        if (res.ok) {
          const g = await res.json()
          const transformed = {
            id: g._id,
            ownerId: g.ownerId,
            name: g.name,
            description: g.description,
            address: g.address,
            price: g.pricePerHour,
            sportType: g.sportType,
            courts: g.numberOfCourts,
            images: g.images || ["/placeholder.svg"],
            rating: g.rating || 0,
          }
          setGround(transformed)
          const c = Array.from({ length: transformed.courts }, (_, i) => ({ id: i + 1, name: `Court ${i + 1}`, isAvailable: true }))
          setCourts(c)
        } else {
          console.error('Failed to load ground', await res.text())
        }
      } catch (e) {
        console.error('Error loading ground', e)
      } finally {
        setIsLoadingGround(false)
      }
    }
    if (groundId) loadGround()
  }, [groundId])

  // Generate time slots and fetch blocked slots when date is selected
  useEffect(() => {
    const generateTimeSlotsAndFetchBlocks = async () => {
      if (!selectedDate || !groundId) return;

      try {
        // Generate all possible time slots
        const allTimeSlots = [];
        for (let hour = 8; hour < 22; hour++) {
          const startTime = `${hour.toString().padStart(2, "0")}:00`;
          const endTime = `${(hour + 1).toString().padStart(2, "0")}:00`;
          allTimeSlots.push({
            id: `${hour}`,
            startTime,
            endTime,
            isAvailable: true, // Will be updated based on bookings and blocks
            isBlocked: false,
            blockReason: undefined,
          });
        }

        // Fetch blocked slots for this ground and date
        const blockedRes = await fetch(`/api/timeblocks?groundId=${groundId}&date=${selectedDate}`);
        const blockedSlots = blockedRes.ok ? await blockedRes.json() : [];
        setBlockedSlots(blockedSlots);

        // Fetch existing bookings for this ground and date
        const bookingsRes = await fetch(`/api/bookings?groundId=${groundId}`);
        const bookings = bookingsRes.ok ? await bookingsRes.json() : [];
        const todayBookings = bookings.filter(b => b.date === selectedDate);

        // Update time slots based on blocked slots and bookings
        const updatedTimeSlots = allTimeSlots.map(slot => {
          // Check if this time slot is blocked
          const isBlocked = blockedSlots.some(block => 
            block.startTime === slot.startTime && 
            block.endTime === slot.endTime
          );
          
          // Check if this time slot is booked
          const isBooked = todayBookings.some(booking => 
            booking.startTime === slot.startTime && 
            booking.endTime === slot.endTime
          );

          return {
            ...slot,
            isAvailable: !isBlocked && !isBooked,
            isBlocked,
            blockReason: isBlocked ? blockedSlots.find(b => b.startTime === slot.startTime)?.reason : undefined,
          };
        });

        setTimeSlots(updatedTimeSlots);
        setCurrentStep("slot");
      } catch (error) {
        console.error('Error loading time slots and blocks:', error);
        // Fallback to basic time slots
        const fallbackSlots = [];
        for (let hour = 8; hour < 22; hour++) {
          const startTime = `${hour.toString().padStart(2, "0")}:00`;
          const endTime = `${(hour + 1).toString().padStart(2, "0")}:00`;
          fallbackSlots.push({
            id: `${hour}`,
            startTime,
            endTime,
            isAvailable: true,
            isBlocked: false,
            blockReason: undefined,
          });
        }
        setTimeSlots(fallbackSlots);
        setCurrentStep("slot");
      }
    };

    generateTimeSlotsAndFetchBlocks();
  }, [selectedDate, groundId]);

  // Redirect if not logged in
  useEffect(() => {
    if (!user) {
      router.push("/login");
    }
  }, [user, router]);

  if (isLoadingGround) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header user={user} onLogout={logout} />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center text-gray-600">Loading ground...</div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!ground) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header user={user} onLogout={logout} />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-navy mb-4">Ground Not Found</h1>
            <Button onClick={() => router.push("/grounds")} className="bg-orange hover:bg-orange/90 text-white">
              Browse Grounds
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const handleDateSelect = () => {
    if (selectedDate) {
      setCurrentStep("slot");
    }
  };

  const handleSlotSelect = (slotId, courtId) => {
    setSelectedSlot(slotId);
    setSelectedCourt(courtId);
  };

  const handleProceedToForm = () => {
    if (selectedSlot && selectedCourt) {
      setCurrentStep("form");
    }
  };

  const handleSubmitBooking = async (bookingData) => {
    try {
      if (!selectedSlotData || !selectedCourt || !ground) return;

      // Compute price by duration * price per hour
      const start = new Date(`2000-01-01 ${selectedSlotData.startTime}`);
      const end = new Date(`2000-01-01 ${selectedSlotData.endTime}`);
      const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      const totalPrice = hours * ground.price;

      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: user.uid,
          ownerId: ground.ownerId || "", // ownerId optional in mock; API validates ground exists
          groundId: ground.id, // using transformed id
          groundName: ground.name,
          groundImage: ground.images?.[0],
          date: selectedDate,
          startTime: selectedSlotData.startTime,
          endTime: selectedSlotData.endTime,
          court: Number(selectedCourt),
          totalPrice,
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        alert(`Failed to create booking: ${errText}`);
        return;
      }

      const { booking } = await response.json();
      setBookingId(booking._id);
      setCurrentStep("confirmation");
    } catch (e) {
      console.error('Create booking failed', e);
      alert('Failed to create booking. Please try again.');
    }
  };

  const selectedSlotData = timeSlots.find((slot) => slot.id === selectedSlot);

  const calculatePrice = () => {
    if (!selectedSlotData) return 0;
    const start = new Date(`2000-01-01 ${selectedSlotData.startTime}`);
    const end = new Date(`2000-01-01 ${selectedSlotData.endTime}`);
    const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    return hours * ground.price;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 py-8 bg-muted-gray">
        <div className="container mx-auto px-4">
          {/* Ground Info Header */}
          <Card className="mb-8">
            <CardContent className="p-6">
              <div className="flex items-start gap-6">
                <img
                  src={ground.images[0] || "/placeholder.svg"}
                  alt={ground.name}
                  className="w-32 h-32 object-cover rounded-lg"
                />
                <div className="flex-1">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h1 className="text-3xl font-bold text-navy mb-2">{ground.name}</h1>
                      <div className="flex items-center gap-4 mb-2">
                        <Badge className="bg-orange text-white">{ground.sportType}</Badge>
                        <span className="text-gray-600">⭐ {ground.rating}</span>
                        <span className="text-gray-600">{ground.courts} courts</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-orange">${ground.price}/hour</div>
                    </div>
                  </div>
                  <p className="text-gray-600 mb-2">{ground.description}</p>
                  <p className="text-sm text-gray-500">📍 {ground.address}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Booking Steps */}
          <div className="mb-8">
            <div className="flex items-center justify-center space-x-4">
              {["date", "slot", "form", "confirmation"].map((step, index) => (
                <div key={step} className="flex items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      currentStep === step
                        ? "bg-orange text-white"
                        : ["date", "slot", "form", "confirmation"].indexOf(currentStep) > index
                        ? "bg-accent-green text-white"
                        : "bg-gray-300 text-gray-600"
                    }`}
                  >
                    {index + 1}
                  </div>
                  {index < 3 && <div className="w-12 h-0.5 bg-gray-300 mx-2" />}
                </div>
              ))}
            </div>
            <div className="flex justify-center mt-2">
              <div className="text-sm text-gray-600">
                {currentStep === "date" && "Select Date"}
                {currentStep === "slot" && "Choose Time & Court"}
                {currentStep === "form" && "Booking Details"}
                {currentStep === "confirmation" && "Confirmation"}
              </div>
            </div>
          </div>

          {/* Step Content */}
          {currentStep === "date" && (
            <Card className="max-w-md mx-auto">
              <CardHeader>
                <CardTitle className="text-navy">Select Date</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="date">Choose your preferred date</Label>
                  <Input
                    id="date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    className="mt-1"
                  />
                </div>
                <Button
                  onClick={handleDateSelect}
                  disabled={!selectedDate}
                  className="w-full bg-orange hover:bg-orange/90 text-white"
                >
                  Continue
                </Button>
              </CardContent>
            </Card>
          )}

          {currentStep === "slot" && (
            <div className="space-y-6">
              <TimeSlotSelector
                selectedDate={selectedDate}
                timeSlots={timeSlots}
                courts={courts}
                pricePerHour={ground.price}
                onSlotSelect={handleSlotSelect}
                selectedSlot={selectedSlot}
                selectedCourt={selectedCourt}
              />
              {selectedSlot && selectedCourt && (
                <div className="text-center">
                  <Button onClick={handleProceedToForm} className="bg-orange hover:bg-orange/90 text-white" size="lg">
                    Proceed to Booking Details
                  </Button>
                </div>
              )}
            </div>
          )}

          {currentStep === "form" && selectedSlotData && (
            <BookingForm
              groundName={ground.name}
              selectedDate={selectedDate}
              selectedSlot={selectedSlotData}
              selectedCourt={selectedCourt}
              totalPrice={calculatePrice()}
              onSubmitBooking={handleSubmitBooking}
              onCancel={() => setCurrentStep("slot")}
            />
          )}

          {currentStep === "confirmation" && selectedSlotData && bookingId && (
            <BookingConfirmation
              bookingId={bookingId}
              groundName={ground.name}
              groundImage={ground.images[0]}
              selectedDate={selectedDate}
              selectedSlot={selectedSlotData}
              selectedCourt={selectedCourt}
              totalPrice={calculatePrice()}
              playerName={user.name}
              playerEmail={user.email}
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
