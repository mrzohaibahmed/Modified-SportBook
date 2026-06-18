"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { formatPKR } from "@/lib/currency";

export function TimeSlotSelector({
  selectedDate,
  timeSlots = [],
  courts = [],
  pricePerHour = 0,
  onSlotSelect,
  selectedSlots = [],
  selectedCourts = [],
  recommendedCount = 0,
  onRefresh,
  onCancel,
  isRefreshing = false,
}) {
  const [hoveredCell, setHoveredCell] = useState(null);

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

  const asPercent = (value) => `${Math.round((Number(value) || 0) * 100)}%`;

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
      total += hours * (slot.pricePerHour ?? pricePerHour);
    });
    return total;
  };

  return (
    <div className="w-full max-w-full space-y-3 md:space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="text-navy">
                Select Time Slots & Courts -{" "}
                {selectedDate ? new Date(selectedDate).toLocaleDateString() : "No date"}
              </CardTitle>
              <p className="text-xs text-gray-500 mt-1">
                {isRefreshing ? "🔄 Updating..." : "🔄 Auto-updates every 5 seconds"}
              </p>
            </div>
            <div className="flex flex-col gap-2 w-full md:w-auto">
              {onRefresh && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  className="text-orange border-orange hover:bg-orange hover:text-white w-full md:w-auto"
                >
                  🔄 Refresh Now
                </Button>
              )}
              {onCancel && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onCancel}
                  className="w-full md:w-auto"
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Click on available cells to select/deselect. You can select multiple slots across different courts.
          </p>
          {recommendedCount > 0 && (
            <p className="text-sm font-medium text-orange mt-1">
              Recommended slots available: {recommendedCount}
            </p>
          )}
        </CardHeader>

        <CardContent>
          {timeSlots.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No time slots available for this date.</p>
            </div>
          ) : (
            <div className="booking-table relative w-full overflow-x-auto md:overflow-x-auto after:content-[''] after:pointer-events-none after:absolute after:right-0 after:top-0 after:h-full after:w-5 after:bg-gradient-to-r after:from-transparent after:to-black/5 md:after:hidden">
              <table className="min-w-[600px] md:min-w-full w-full table-fixed border-separate">
                <thead>
                  <tr className="bg-navy text-white">
                    <th className="w-[35%] min-w-[120px] md:w-auto md:min-w-0 sticky left-0 z-[2] md:static md:z-auto border border-gray-300 bg-navy px-2 py-1.5 md:py-2 text-left text-xs font-semibold whitespace-nowrap md:text-sm">
                      Time
                    </th>
                    {courts.map((court) => (
                      <th
                        key={court.id}
                        className="border border-gray-300 px-2 py-1.5 md:py-2 text-center text-xs font-semibold whitespace-nowrap md:text-sm"
                      >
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
                        <td className="w-[35%] min-w-[120px] md:w-auto md:min-w-0 sticky left-0 z-[2] md:static md:z-auto border border-gray-300 bg-white px-2 py-1.5 md:py-2 text-xs font-medium text-navy whitespace-nowrap md:text-sm overflow-hidden text-ellipsis">
                          <div className="flex items-center gap-1.5 md:gap-2 overflow-hidden">
                            <span className="text-lg">{weatherIcon}</span>
                            <span className="overflow-hidden text-ellipsis">{formattedTime}</span>
                            {slot.isRecommendedSlot && slot.slotRecommendation && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex cursor-help">
                                    <Badge className="bg-orange text-white">Recommended</Badge>
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="w-72 p-3">
                                  <div className="space-y-3">
                                    <div className="text-sm font-semibold text-white">Recommendation Scores</div>
                                    <div className="rounded-md border border-white/20 p-2">
                                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-white/90">
                                        <span>History:</span>
                                        <span className="text-right">{asPercent(slot.slotRecommendation.factors?.history)}</span>
                                        <span>Weather:</span>
                                        <span className="text-right">{asPercent(slot.slotRecommendation.factors?.weather)}</span>
                                        <span>Peak Hours:</span>
                                        <span className="text-right">{asPercent(slot.slotRecommendation.factors?.peak)}</span>
                                        <span>Availability:</span>
                                        <span className="text-right">{asPercent(slot.slotRecommendation.factors?.availability)}</span>
                                        <span className="font-semibold text-white">Total Combined:</span>
                                        <span className="text-right font-semibold text-white">
                                          {Number(slot.slotRecommendation.score) || 0}%
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            )}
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
                          const blockReasonForCourt =
                            slot.blockedReasonsByCourt?.[court.id] || slot.blockReason || "Not available";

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
                            <td key={court.id} className="border border-gray-300 px-2 py-1.5 md:py-2 text-center whitespace-nowrap overflow-hidden text-ellipsis">
                              <Tooltip open={hoveredCell === slotKey}>
                                <TooltipTrigger asChild>
                                  <div
                                    className="w-full"
                                    onMouseEnter={() => setHoveredCell(slotKey)}
                                    onMouseLeave={() => setHoveredCell(null)}
                                    onFocus={() => setHoveredCell(slotKey)}
                                    onBlur={() => setHoveredCell(null)}
                                  >
                                    <Button
                                      onClick={() => {
                                        if (!available) return;
                                        // toggle selection via parent callback
                                        onSlotSelect(slot.id, court.id);
                                      }}
                                      disabled={!available}
                                      className={`w-full max-w-full h-10 md:h-12 px-1 md:px-2 py-1.5 md:py-2 text-xs font-medium whitespace-nowrap overflow-hidden text-ellipsis transition-all ${btnClasses}`}
                                      title={
                                        isSelected 
                                          ? "Click to deselect" 
                                          : isPast
                                          ? "This time has already passed"
                                          : isBlocked 
                                          ? `Blocked: ${blockReasonForCourt}` 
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
                                    >
                                      {cellLabel}
                                    </Button>
                                  </div>
                                </TooltipTrigger>
                                {(isBlocked || isBooked || isReservedByOthers) && (
                                  <TooltipContent side="top" className="max-w-xs text-xs">
                                    {isBlocked
                                      ? `Blocked: ${blockReasonForCourt}`
                                      : isBooked
                                      ? "This slot has already been booked."
                                      : "This slot is reserved by another player."}
                                  </TooltipContent>
                                )}
                              </Tooltip>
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
          <CardContent className="p-4 md:p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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

              <div className="text-left md:text-right">
                <div className="text-2xl md:text-3xl font-bold text-orange">{formatPKR(totalSelectedPrice())}</div>
                <div className="text-sm text-gray-600">Total Price</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
