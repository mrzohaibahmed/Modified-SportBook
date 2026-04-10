"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { formatPKR } from "@/lib/currency";

export function TimeSlotSelector({
  selectedDate,
  timeSlots = [],
  courts = [],
  pricePerHour = 0,
  onSlotSelect,
  selectedSlots = [],
  selectedCourts = [],
  onRefresh,
  isRefreshing = false,
}) {
  const [hoveredSlot, setHoveredSlot] = useState(null);

  const getWeatherIcon = (hour) => {
    if (hour >= 0 && hour < 6) return "🌙"; // Night
    if (hour >= 6 && hour < 9) return "🌄"; // Sunrise/Early morning
    if (hour >= 9 && hour < 12) return "☀️"; // Sunny morning
    if (hour >= 12 && hour < 17) return "☀️"; // Sunny afternoon
    if (hour >= 17 && hour < 19) return "🌅"; // Sunset/Evening
    if (hour >= 19 && hour < 21) return "🌆"; // Dusk
    return "🌙"; // Night
  };

  const formatTimeRange = (startTime, endTime) => {
    const formatTime = (time) => {
      const [hour] = time.split(":");
      const hourNum = Number.parseInt(hour);
      const ampm = hourNum >= 12 ? "pm" : "am";
      const displayHour = hourNum % 12 || 12;
      return `${displayHour}:00 ${ampm}`;
    };
    return `${formatTime(startTime)} - ${formatTime(endTime)}`;
  };

  // Helper to compute per-slot-per-court availability
  // We check if the specific court is blocked or booked
  const isCellAvailable = (slot, court) => {
    if (!slot || !court) return false;
    if (slot.isPastSlot) return false;

    // Check if this specific court is blocked
    if (slot.blockedCourts && slot.blockedCourts.includes(court.id)) {
      return false;
    }
    
    // Check if this specific court is booked
    if (slot.bookedCourts && slot.bookedCourts.includes(court.id)) {
      return false;
    }

    // Check if this specific court is reserved by another user
    if (slot.reservedCourtsByOthers && slot.reservedCourtsByOthers.includes(court.id)) {
      return false;
    }
    
    // General availability check
    if (!slot.isAvailable || !court.isAvailable) {
      return false;
    }
    
    return true;
  };

  // Total price for selected slots
  const totalSelectedPrice = () => {
    if (!selectedSlots || selectedSlots.length === 0) return 0;
    let total = 0;
    selectedSlots.forEach((slotKey) => {
      const [slotId] = slotKey.split("-");
      const slot = timeSlots.find((s) => s.id === slotId);
      if (!slot) return;
      const start = new Date(`2000-01-01 ${slot.startTime}`);
      const end = new Date(`2000-01-01 ${slot.endTime}`);
      const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      total += hours * pricePerHour;
    });
    return total;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-navy">
                Select Time Slots & Courts -{" "}
                {selectedDate ? new Date(selectedDate).toLocaleDateString() : "No date"}
              </CardTitle>
              <p className="text-xs text-gray-500 mt-1">
                {isRefreshing ? "🔄 Updating..." : "🔄 Auto-updates every 5 seconds"}
              </p>
            </div>
            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRefresh}
                className="text-orange border-orange hover:bg-orange hover:text-white"
              >
                🔄 Refresh Now
              </Button>
            )}
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Click on available cells to select/deselect. You can select multiple slots across different courts.
          </p>
        </CardHeader>

        <CardContent>
          {timeSlots.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No time slots available for this date.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-navy text-white">
                    <th className="border border-gray-300 p-3 text-left font-semibold">Time</th>
                    {courts.map((court) => (
                      <th key={court.id} className="border border-gray-300 p-3 text-center font-semibold">
                        {court.name}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {timeSlots.map((slot) => {
                    const hour = Number.parseInt(slot.startTime.split(":")[0]);
                    const weatherIcon = getWeatherIcon(hour);
                    const formattedTime = formatTimeRange(slot.startTime, slot.endTime);

                    return (
                      <tr key={slot.id} className="hover:bg-muted-gray/30 transition-colors">
                        <td className="border border-gray-300 p-3 font-medium text-navy whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{weatherIcon}</span>
                            <span>{formattedTime}</span>
                          </div>
                        </td>

                        {courts.map((court) => {
                          const slotKey = `${slot.id}-${court.id}`;
                          const isSelected = selectedSlots.includes(slotKey);
                          
                          // Check if this specific court is blocked or booked
                          const isBlocked = slot.blockedCourts && slot.blockedCourts.includes(court.id);
                          const isBooked = slot.bookedCourts && slot.bookedCourts.includes(court.id);
                          const isReservedByYou = slot.reservedCourtsByYou && slot.reservedCourtsByYou.includes(court.id);
                          const isReservedByOthers =
                            slot.reservedCourtsByOthers && slot.reservedCourtsByOthers.includes(court.id);
                          const isPast = !!slot.isPastSlot;

                          // Determine availability per cell using both slot and court availability
                          const available =
                            !isPast && isCellAvailable(slot, court) && !isBlocked && !isBooked && !isReservedByOthers;

                          const cellLabel = isSelected
                            ? "✓ Selected"
                            : isPast
                            ? "Past"
                            : isBlocked
                            ? "Blocked"
                            : isBooked
                            ? "Booked"
                            : isReservedByOthers
                            ? "Reserved"
                            : isReservedByYou
                            ? "Reserved (You)"
                            : available
                            ? "Available"
                            : "Unavailable";

                          const btnClasses = isSelected
                            ? "bg-orange text-white hover:bg-orange/90"
                            : isPast
                            ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                            : isBlocked
                            ? "bg-red-100 text-red-700 cursor-not-allowed"
                            : isBooked
                            ? "bg-gray-300 text-gray-700 cursor-not-allowed"
                            : isReservedByOthers
                            ? "bg-red-100 text-red-700 cursor-not-allowed"
                            : isReservedByYou
                            ? "bg-orange/20 text-orange-800 hover:bg-orange/30"
                            : available
                            ? "bg-accent-green text-white hover:bg-accent-green/90"
                            : "bg-gray-200 text-gray-500 cursor-not-allowed";

                          return (
                            <td key={court.id} className="border border-gray-300 p-2 text-center">
                              <Button
                                onClick={() => {
                                  if (!available) return;
                                  // toggle selection via parent callback
                                  onSlotSelect(slot.id, court.id);
                                }}
                                disabled={!available}
                                className={`w-full h-12 text-xs font-medium transition-all ${btnClasses}`}
                                title={
                                  isSelected 
                                    ? "Click to deselect" 
                                    : isPast
                                    ? "This time has already passed"
                                    : isBlocked 
                                    ? `Blocked: ${slot.blockReason || "Not available"}` 
                                    : isBooked 
                                    ? "This slot is already booked by another user" 
                                    : isReservedByOthers
                                    ? "This slot is currently reserved by another user"
                                    : isReservedByYou
                                    ? "This slot is reserved by you"
                                    : available 
                                    ? "Click to select this time slot" 
                                    : "Not available"
                                }
                                onMouseEnter={() => setHoveredSlot(slot.id)}
                                onMouseLeave={() => setHoveredSlot(null)}
                              >
                                {cellLabel}
                              </Button>

                              {/* Show block reason on hover */}
                              {hoveredSlot === slot.id && isBlocked && slot.blockReason && (
                                <div className="mt-2 text-xs text-red-600">{slot.blockReason}</div>
                              )}
                              
                              {/* Show booking info on hover */}
                              {hoveredSlot === slot.id && isBooked && !isBlocked && (
                                <div className="mt-2 text-xs text-gray-600">This slot has been booked</div>
                              )}

                              {/* Show reservation info on hover */}
                              {hoveredSlot === slot.id && isReservedByOthers && (
                                <div className="mt-2 text-xs text-red-600">Reserved by another player</div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selection Summary */}
      {selectedSlots.length > 0 && (
        <Card className="border-orange bg-orange/5">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-navy">Selection Summary</h3>
                <p className="text-gray-600 mt-2">
                  {selectedSlots.length} slot{selectedSlots.length > 1 ? "s" : ""} selected
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedSlots.map((slotKey) => {
                    const [slotId, courtId] = slotKey.split("-");
                    const slot = timeSlots.find((s) => s.id === slotId);
                    return (
                      <Badge key={slotKey} className="px-2 py-1">
                        Court {courtId}: {slot?.startTime} - {slot?.endTime}
                      </Badge>
                    );
                  })}
                </div>
              </div>

              <div className="text-right">
                <div className="text-3xl font-bold text-orange">{formatPKR(totalSelectedPrice())}</div>
                <div className="text-sm text-gray-600">Total Price</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
