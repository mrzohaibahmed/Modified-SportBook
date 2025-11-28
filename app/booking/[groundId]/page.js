"use client";

import { useState, useEffect, useRef } from "react";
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
  const { user, logout, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const groundId = params.groundId;
  const [isRedirecting, setIsRedirecting] = useState(false);
  const hasRedirected = useRef(false);

  const [ground, setGround] = useState(null);
  const [isLoadingGround, setIsLoadingGround] = useState(true);
  const [selectedDate, setSelectedDate] = useState("");
  const [timeSlots, setTimeSlots] = useState([]);
  const [courts, setCourts] = useState([]);
  const [blockedSlots, setBlockedSlots] = useState([]);
  const [dateBookings, setDateBookings] = useState([]);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Multi-select state
  const [selectedSlots, setSelectedSlots] = useState([]); // elements like "12-2" -> slotId-courtId
  const [selectedCourts, setSelectedCourts] = useState([]); // unique court ids
  const [currentStep, setCurrentStep] = useState("date");
  const [bookingId, setBookingId] = useState(null);

  // Load ground from DB (or mock)
  useEffect(() => {
    const loadGround = async () => {
      try {
        const res = await fetch(`/api/grounds?id=${groundId}`);
        if (res.ok) {
          const g = await res.json();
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
          };
          setGround(transformed);
          const c = Array.from({ length: transformed.courts }, (_, i) => ({ id: i + 1, name: `Court ${i + 1}`, isAvailable: true }));
          setCourts(c);
        } else {
          console.error('Failed to load ground', await res.text());
        }
      } catch (e) {
        console.error('Error loading ground', e);
      } finally {
        setIsLoadingGround(false);
      }
    };
    if (groundId) loadGround();
  }, [groundId]);

  // Generate time slots and fetch blocked slots when date is selected
  const generateTimeSlotsAndFetchBlocks = async (force = false) => {
    if (!selectedDate || !groundId) return;

    setIsRefreshing(true);
    try {
      // Generate all possible time slots (24-hour range 00:00 - 23:00)
      const allTimeSlots = [];
      for (let hour = 0; hour < 24; hour++) {
        const startTime = `${hour.toString().padStart(2, "0")}:00`;
        const endTime = `${(hour + 1).toString().padStart(2, "0")}:00`;
        allTimeSlots.push({
          id: `${hour}`,
          startTime,
          endTime,
          isAvailable: true, // updated below
          isBlocked: false,
          blockReason: undefined,
        });
      }

      // Fetch blocked slots for this ground and date
      const blockedRes = await fetch(`/api/timeblocks?groundId=${groundId}&date=${selectedDate}`, {
        cache: force ? 'no-cache' : 'default',
      });
      const blockedSlotsPayload = blockedRes.ok ? await blockedRes.json() : [];
      setBlockedSlots(blockedSlotsPayload);

      // Fetch existing bookings for this ground and date
      const bookingsRes = await fetch(`/api/bookings?groundId=${groundId}`, {
        cache: force ? 'no-cache' : 'default',
      });
      const bookings = bookingsRes.ok ? await bookingsRes.json() : [];
      const todayBookings = bookings.filter(b => b.date === selectedDate);
      setDateBookings(todayBookings);

      // Update time slots based on per-court availability
      const numCourts = ground?.courts || 0;
      const updatedTimeSlots = allTimeSlots.map(slot => {
        // Blocks for this time
        const blockedForTime = blockedSlotsPayload.filter(block =>
          block.startTime === slot.startTime && block.endTime === slot.endTime
        );
        const blockedCourts = new Set(blockedForTime.map(b => b.court));

        // Extract booked courts from bookings - handle both old and new format
        const bookedCourts = new Set();
        todayBookings.forEach(b => {
          // New format with slots array
          if (b.slots && Array.isArray(b.slots)) {
            b.slots.forEach(s => {
              if (s.startTime === slot.startTime && s.endTime === slot.endTime) {
                bookedCourts.add(s.court);
              }
            });
          } else if (b.startTime === slot.startTime && b.endTime === slot.endTime) {
            // Legacy format
            bookedCourts.add(b.court);
          }
        });

        // Count free courts
        let freeCourts = 0;
        for (let c = 1; c <= numCourts; c++) {
          if (!blockedCourts.has(c) && !bookedCourts.has(c)) freeCourts++;
        }

        const isAnyBlocked = blockedForTime.length > 0;

        return {
          ...slot,
          isAvailable: freeCourts > 0,
          isBlocked: isAnyBlocked && freeCourts === 0,
          blockReason: isAnyBlocked ? blockedForTime[0]?.reason : undefined,
          blockedCourts: Array.from(blockedCourts), // Store which courts are blocked
          bookedCourts: Array.from(bookedCourts), // Store which courts are booked
        };
      });

      setTimeSlots(updatedTimeSlots);
      setCurrentStep("slot");
      setLastUpdateTime(new Date());
    } catch (error) {
      console.error('Error loading time slots and blocks:', error);
      // Fallback to basic time slots (24-hour fallback)
      const fallbackSlots = [];
      for (let hour = 0; hour < 24; hour++) {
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
    } finally {
      setIsRefreshing(false);
    }
  };

  // Add refresh event listener
  useEffect(() => {
    const handleRefresh = () => {
      if (selectedDate && groundId) {
        // Re-trigger the time slot generation
        generateTimeSlotsAndFetchBlocks(true);
      }
    };

    window.addEventListener('refreshTimeSlots', handleRefresh);
    return () => window.removeEventListener('refreshTimeSlots', handleRefresh);
  }, [selectedDate, groundId]);

  // Auto-refresh availability every 5 seconds when on slot selection step
  useEffect(() => {
    if (currentStep === "slot" && selectedDate && groundId) {
      const interval = setInterval(() => {
        console.log("🔄 Auto-refreshing availability...");
        generateTimeSlotsAndFetchBlocks(true);
      }, 5000); // Refresh every 5 seconds

      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, selectedDate, groundId]);

  // Function to handle manual refresh
  const handleManualRefresh = () => {
    console.log("🔄 Manual refresh triggered");
    generateTimeSlotsAndFetchBlocks(true);
  };

  useEffect(() => {
    generateTimeSlotsAndFetchBlocks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, groundId, ground?.courts]);

  // Update courts availability when timeSlots/dateBookings/blockedSlots change and when selections change
  // Also check if any selected slots become unavailable and deselect them
  useEffect(() => {
    if (!ground) return;
    const numCourts = ground.courts || 0;

    // Always mark ALL courts as available by default
    const courtAvailability = {};
    for (let i = 1; i <= numCourts; i++) courtAvailability[i] = true;

    // Check which selected slots are still available
    const stillAvailable = [];
    const noLongerAvailable = [];

    selectedSlots.forEach(slotKey => {
      const [slotIdStr, courtIdStr] = slotKey.split("-");
      const slotId = slotIdStr;
      const courtId = Number(courtIdStr);
      const slot = timeSlots.find(s => s.id === slotId);
      if (!slot) return;

      const blockedForTime = blockedSlots.filter(b => b.startTime === slot.startTime && b.endTime === slot.endTime);
      const blockedCourts = new Set(blockedForTime.map(b => b.court));
      
      // Check bookings in both old and new format
      const bookedCourts = new Set();
      dateBookings.forEach(b => {
        // New format with slots array
        if (b.slots && Array.isArray(b.slots)) {
          b.slots.forEach(s => {
            if (s.startTime === slot.startTime && s.endTime === slot.endTime) {
              bookedCourts.add(s.court);
            }
          });
        } else if (b.startTime === slot.startTime && b.endTime === slot.endTime) {
          // Legacy format
          bookedCourts.add(b.court);
        }
      });

      const isAvailable = !blockedCourts.has(courtId) && !bookedCourts.has(courtId);

      if (isAvailable) {
        stillAvailable.push(slotKey);
      } else {
        noLongerAvailable.push(slotKey);
      }
    });

    // If any selected slots are no longer available, deselect them and notify the user
    if (noLongerAvailable.length > 0 && currentStep === "slot") {
      setSelectedSlots(stillAvailable);
      console.warn("🚫 Some selected slots are no longer available:", noLongerAvailable);
      // You could show a toast notification here instead of console log
    }

    const newCourts = Array.from({ length: numCourts }, (_, i) => {
      const id = i + 1;
      return { id, name: `Court ${id}`, isAvailable: !!courtAvailability[id] };
    });
    setCourts(newCourts);
  }, [selectedSlots, timeSlots, blockedSlots, dateBookings, ground, currentStep]);

  // Redirect if not logged in or if user is a ground owner
  useEffect(() => {
    // Wait for auth to finish loading
    if (authLoading) {
      return;
    }

    if (!user) {
      router.replace("/login");
      return;
    }
    
    // Prevent ground owners from accessing booking page
    // Check both user.role and localStorage as fallback
    const userRole = user?.role || localStorage.getItem("userRole");
    
    if (userRole === "owner" && !hasRedirected.current) {
      console.log("Ground owner detected, redirecting...");
      hasRedirected.current = true;
      setIsRedirecting(true);
      // Show alert first
      alert("Log in from user account to proceed booking");
      // Use window.location.replace for a hard redirect that can't be cancelled
      window.location.replace("/owner-dashboard");
    }
  }, [user, router, authLoading]);

  // Early returns after hooks
  if (authLoading || !user || isRedirecting) {
    return null;
  }

  // Prevent ground owners from accessing booking page (double check)
  if (user.role === "owner") {
    return null;
  }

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

  // Multi-select handler: toggles slot-court selection
  const handleSlotSelect = (slotId, courtId) => {
    const slotKey = `${slotId}-${courtId}`;
    setSelectedSlots(prev => {
      if (prev.includes(slotKey)) {
        const next = prev.filter(s => s !== slotKey);
        setSelectedCourts(prevCourts => {
          const stillHasCourt = next.some(s => Number(s.split("-")[1]) === courtId);
          if (stillHasCourt) return prevCourts;
          return prevCourts.filter(c => c !== courtId);
        });
        return next;
      } else {
        setSelectedCourts(prevCourts => (prevCourts.includes(courtId) ? prevCourts : [...prevCourts, courtId]));
        return [...prev, slotKey];
      }
    });
  };

  // Checks availability for a specific slot-court pair
  const checkSlotAvailability = async (slotId, courtId) => {
    try {
      const slot = timeSlots.find(s => s.id === slotId);
      if (!slot) return false;

      const response = await fetch(`/api/availability?groundId=${ground.id}&date=${selectedDate}&startTime=${slot.startTime}&court=${courtId}`);
      if (!response.ok) return false;

      const data = await response.json();
      return data.isAvailable;
    } catch (error) {
      console.error('Error checking slot availability:', error);
      return false;
    }
  };

  // Before proceeding, ensure all currently selected slots are still available
  const handleProceedToForm = async () => {
    if (selectedSlots.length === 0) return;

    for (const slotKey of selectedSlots) {
      const [slotId, courtIdStr] = slotKey.split("-");
      const courtId = Number(courtIdStr);
      const isAvailable = await checkSlotAvailability(slotId, courtId);
      if (!isAvailable) {
        alert(`One of your selected slots (slot ${slotId}, court ${courtId}) is no longer available. Please refresh selections.`);
        const event = new Event('refreshTimeSlots');
        window.dispatchEvent(event);
        setCurrentStep("slot");
        return;
      }
    }

    setCurrentStep("form");
  };

  // Booking submission for multiple selected slots
  const handleSubmitBooking = async (bookingData) => {
    try {
      if (!selectedSlots.length || !ground) return;

      const bookingItems = selectedSlots.map(slotKey => {
        const [slotId, courtIdStr] = slotKey.split("-");
        const courtId = Number(courtIdStr);
        const slot = timeSlots.find(s => s.id === slotId);
        return {
          startTime: slot?.startTime,
          endTime: slot?.endTime,
          court: courtId,
          pricePerHour: ground.price,
        };
      });

      const totalPrice = bookingItems.reduce((sum, item) => {
        const start = new Date(`2000-01-01 ${item.startTime}`);
        const end = new Date(`2000-01-01 ${item.endTime}`);
        const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
        return sum + hours * item.pricePerHour;
      }, 0);

      const response = await fetch('/api/bookings/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: user.uid,
          ownerId: ground.ownerId || "",
          groundId: ground.id,
          groundName: ground.name,
          groundImage: ground.images?.[0],
          date: selectedDate,
          items: bookingItems,
          totalPrice,
          meta: bookingData || {},
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        let errorMessage = errorData.message || 'Failed to create booking';

        if (response.status === 403) {
          // Ground owner trying to book
          errorMessage = 'Log in from user account to proceed booking';
        } else if (response.status === 409) {
          if (errorData.reason) {
            errorMessage = `Slot is blocked by owner: ${errorData.reason}`;
          } else {
            errorMessage = 'One or more slots have been booked by another user. Please refresh and try again.';
          }
        }

        alert(errorMessage);
        const event = new Event('refreshTimeSlots');
        window.dispatchEvent(event);
        setCurrentStep("slot");
        return;
      }

      const payload = await response.json().catch(() => ({}));
      const bookingReference = payload.bookingId || (payload.bookings && payload.bookings[0]?._id) || `BK${Date.now()}`;
      setBookingId(bookingReference);
      setCurrentStep("confirmation");
    } catch (e) {
      console.error('Create booking failed', e);
      alert('Failed to create booking. Please try again.');
    }
  };

  // Calculate total price from multi-selection
  const calculatePrice = () => {
    if (!selectedSlots.length || !ground) return 0;
    let total = 0;
    selectedSlots.forEach(slotKey => {
      const [slotId] = slotKey.split("-");
      const slot = timeSlots.find(s => s.id === slotId);
      if (!slot) return;
      const start = new Date(`2000-01-01 ${slot.startTime}`);
      const end = new Date(`2000-01-01 ${slot.endTime}`);
      const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      total += hours * ground.price;
    });
    return total;
  };

  // Format currency to PKR
  const formatPKR = (amount) => {
    try {
      return `PKR ${Number(amount).toLocaleString()}`;
    } catch {
      return `PKR ${amount}`;
    }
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
                      <div className="text-2xl font-bold text-orange">
                        {formatPKR(ground.price)}/hour
                      </div>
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
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                      currentStep === step
                        ? "bg-orange text-white"
                        : ["date", "slot", "form", "confirmation"].indexOf(currentStep) > index
                          ? "bg-orange text-white"
                          : "bg-gray-300 text-gray-600"
                    }`}
                  >
                    {index + 1}
                  </div>
                  {index < 3 && (
                    <div
                      className={`w-12 h-0.5 mx-2 transition-all ${
                        ["date", "slot", "form", "confirmation"].indexOf(currentStep) > index
                          ? "bg-orange"
                          : "bg-gray-300"
                      }`}
                    />
                  )}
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
                selectedSlots={selectedSlots}
                onRefresh={handleManualRefresh}
                isRefreshing={isRefreshing}
              />
              {selectedSlots.length > 0 && (
                <div className="text-center">
                  <Button onClick={handleProceedToForm} className="bg-orange hover:bg-orange/90 text-white" size="lg">
                    Proceed to Booking Details ({selectedSlots.length} slot{selectedSlots.length > 1 ? "s" : ""}) — {formatPKR(calculatePrice())}
                  </Button>
                </div>
              )}
            </div>
          )}

          {currentStep === "form" && selectedSlots.length > 0 && (
            <BookingForm
              groundName={ground.name}
              selectedDate={selectedDate}
              selectedSlots={selectedSlots}
              timeSlots={timeSlots}
              courts={courts}
              totalPrice={calculatePrice()}
              onSubmitBooking={handleSubmitBooking}
              onCancel={() => setCurrentStep("slot")}
            />
          )}

          {currentStep === "confirmation" && selectedSlots.length > 0 && bookingId && (
            <BookingConfirmation
              bookingId={bookingId}
              groundName={ground.name}
              groundImage={ground.images[0]}
              selectedDate={selectedDate}
              selectedSlots={selectedSlots}
              timeSlots={timeSlots}
              courts={courts}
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
