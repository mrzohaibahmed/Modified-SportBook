"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Info, Lock, RefreshCw, Sparkles, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPKR } from "@/lib/currency";
import { cn } from "@/lib/utils";

/** "6 AM", "12 PM" */
export function formatHourLabel(hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12} ${suffix}`;
}

/** "6–7 AM", "11 AM–12 PM" */
export function formatSlotRange(startTime, endTime) {
  const s = Number.parseInt(String(startTime).split(":")[0], 10);
  const e = Number.parseInt(String(endTime).split(":")[0], 10);
  const sLabel = formatHourLabel(s);
  const eLabel = formatHourLabel(e);
  const [sNum, sSuf] = sLabel.split(" ");
  const [eNum, eSuf] = eLabel.split(" ");
  return sSuf === eSuf ? `${sNum}–${eNum} ${eSuf}` : `${sLabel}–${eLabel}`;
}

const GROUPS = [
  { key: "early", label: "Early morning", from: 0, to: 5 },
  { key: "morning", label: "Morning", from: 6, to: 11 },
  { key: "afternoon", label: "Afternoon", from: 12, to: 16 },
  { key: "evening", label: "Evening", from: 17, to: 23 },
];

const asPercent = (value) => `${Math.round((Number(value) || 0) * 100)}%`;

// Per-slot-per-court availability (unchanged rules from the previous grid).
function cellState(slot, court, selectedSlots) {
  const slotKey = `${slot.id}-${court.id}`;
  const isSelected = selectedSlots.includes(slotKey);
  const isBlocked = !!slot.blockedCourts?.includes(court.id);
  const isBooked = !!slot.bookedCourts?.includes(court.id);
  const isReservedByYou = !!slot.reservedCourtsByYou?.includes(court.id);
  const isReservedByOthers = !!slot.reservedCourtsByOthers?.includes(court.id);
  const isPast = !!slot.isPastSlot;
  const available =
    !isPast &&
    !isBlocked &&
    !isBooked &&
    !isReservedByOthers &&
    slot.isAvailable !== false &&
    court.isAvailable !== false;
  const blockReason = slot.blockedReasonsByCourt?.[court.id] || slot.blockReason || "Not available";

  let state = "unavailable";
  if (isSelected) state = "selected";
  else if (isPast) state = "past";
  else if (isBlocked) state = "blocked";
  else if (isBooked) state = "booked";
  else if (isReservedByOthers) state = "held";
  else if (isReservedByYou) state = "yours";
  else if (available) state = "open";

  return { slotKey, state, available, blockReason };
}

const STATE_COPY = {
  open: "Available",
  selected: "Selected",
  yours: "Held by you",
  held: "Held",
  blocked: "Blocked",
  booked: "Booked",
  past: "Past",
  unavailable: "Unavailable",
};

function SlotPill({ slot, court, state, blockReason, onToggle, basePrice }) {
  const range = formatSlotRange(slot.startTime, slot.endTime);
  const interactive = state === "open" || state === "selected" || state === "yours";
  const price = slot.pricePerHour;
  const showPrice = interactive && typeof price === "number" && price !== basePrice;

  const description =
    state === "blocked"
      ? `Blocked: ${blockReason}`
      : state === "booked"
      ? "Already booked by another player"
      : state === "held"
      ? "Being booked by another player right now"
      : state === "past"
      ? "This time has already passed"
      : state === "selected"
      ? "Selected — tap to remove"
      : state === "yours"
      ? "Reserved by you"
      : "Available — tap to select";

  return (
    <button
      type="button"
      disabled={!interactive}
      aria-pressed={state === "selected"}
      aria-label={`${range}, ${court.name}. ${description}${slot.isRecommendedSlot ? ". Recommended" : ""}`}
      title={description}
      onClick={() => interactive && onToggle(slot.id, court.id)}
      className={cn(
        "relative flex h-14 min-w-0 flex-col items-center justify-center rounded-2xl px-1 text-sm font-semibold transition-all duration-150",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        state === "open" &&
          "bg-slot-open/10 text-foreground ring-1 ring-inset ring-slot-open/50 hover:bg-slot-open/20 active:scale-[0.97]",
        state === "selected" && "bg-slot-selected text-navy shadow-sm active:scale-[0.97]",
        state === "yours" && "bg-slot-selected/15 text-foreground ring-1 ring-inset ring-slot-selected hover:bg-slot-selected/25",
        (state === "held" || state === "blocked") && "cursor-not-allowed bg-slot-held/10 text-slot-held",
        (state === "booked" || state === "past" || state === "unavailable") &&
          "cursor-not-allowed bg-secondary text-muted-foreground"
      )}
    >
      <span className={cn("truncate", (state === "booked" || state === "past") && "line-through decoration-1")}>
        {range}
      </span>
      <span className="flex items-center gap-1 text-[11px] font-medium opacity-90">
        {state === "selected" && <Check className="size-3" aria-hidden />}
        {(state === "held" || state === "blocked") && <Lock className="size-3" aria-hidden />}
        {state === "open" ? (showPrice ? formatPKR(price) : <span className="size-1.5 rounded-full bg-slot-open" aria-hidden />) : STATE_COPY[state]}
      </span>
      {slot.isRecommendedSlot && interactive && (
        <Sparkles className="absolute right-1.5 top-1.5 size-3 text-orange" aria-hidden />
      )}
    </button>
  );
}

function Legend() {
  const items = [
    { label: "Open", swatch: "bg-slot-open" },
    { label: "Selected", swatch: "bg-slot-selected" },
    { label: "Held / blocked", swatch: "bg-slot-held" },
    { label: "Booked / past", swatch: "bg-slot-booked" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-full", i.swatch)} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function TimeSlotSelector({
  selectedDate,
  timeSlots = [],
  courts = [],
  pricePerHour = 0,
  onSlotSelect,
  selectedSlots = [],
  recommendedCount = 0,
  onRefresh,
  onCancel,
  isRefreshing = false,
}) {
  const [activeCourtId, setActiveCourtId] = useState(courts[0]?.id ?? 1);

  useEffect(() => {
    if (!courts.some((c) => c.id === activeCourtId) && courts[0]) setActiveCourtId(courts[0].id);
  }, [courts, activeCourtId]);

  const activeCourt = courts.find((c) => c.id === activeCourtId) || courts[0];

  const courtStats = useMemo(
    () =>
      courts.map((court) => {
        let free = 0;
        let picked = 0;
        timeSlots.forEach((slot) => {
          const { state } = cellState(slot, court, selectedSlots);
          if (state === "open" || state === "yours") free++;
          if (state === "selected") picked++;
        });
        return { id: court.id, free, picked };
      }),
    [courts, timeSlots, selectedSlots]
  );

  const groups = useMemo(() => {
    return GROUPS.map((g) => {
      const slots = timeSlots.filter((s) => {
        const h = Number.parseInt(String(s.startTime).split(":")[0], 10);
        return h >= g.from && h <= g.to;
      });
      return { ...g, slots, allPast: slots.length > 0 && slots.every((s) => s.isPastSlot) };
    }).filter((g) => g.slots.length > 0);
  }, [timeSlots]);

  const hiddenPastGroups = groups.filter((g) => g.allPast).length;
  const recommended = timeSlots.filter((s) => s.isRecommendedSlot && s.slotRecommendation && !s.isPastSlot);

  if (!timeSlots.length) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-10 w-full rounded-full" />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
        <span className="sr-only">Loading times…</span>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Court switcher */}
      {courts.length > 1 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-foreground" id="court-switcher-label">
            Court
          </p>
          <div
            role="tablist"
            aria-labelledby="court-switcher-label"
            className="no-scrollbar relative -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"
          >
            {courts.map((court) => {
              const stats = courtStats.find((s) => s.id === court.id);
              const active = court.id === activeCourt?.id;
              return (
                <button
                  key={court.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCourtId(court.id)}
                  className={cn(
                    "relative flex h-12 shrink-0 flex-col items-center justify-center rounded-2xl px-4 text-sm font-semibold transition-colors",
                    active ? "bg-navy text-white dark:bg-white dark:text-navy" : "bg-secondary text-foreground hover:bg-secondary/70"
                  )}
                >
                  <span>{court.name}</span>
                  <span className={cn("text-[11px] font-medium", active ? "opacity-80" : "text-muted-foreground")}>
                    {stats?.free ?? 0} free
                  </span>
                  {stats?.picked > 0 && (
                    <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-orange text-[11px] font-bold text-navy">
                      {stats.picked}
                      <span className="sr-only"> selected</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Live status */}
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-slot-open opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-slot-open" />
          </span>
          {isRefreshing ? "Updating availability…" : "Live · updates every 5 seconds"}
        </p>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            <RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin motion-reduce:animate-none")} aria-hidden />
            Refresh
          </button>
        )}
      </div>

      {/* Slots */}
      {activeCourt && (
        <div className="space-y-5" role="tabpanel" aria-label={`${activeCourt.name} times`}>
          {hiddenPastGroups > 0 && (
            <p className="text-xs text-muted-foreground">Earlier times today have passed.</p>
          )}
          {groups
            .filter((g) => !g.allPast)
            .map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </h4>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {group.slots.map((slot) => {
                    const { state, blockReason } = cellState(slot, activeCourt, selectedSlots);
                    return (
                      <SlotPill
                        key={slot.id}
                        slot={slot}
                        court={activeCourt}
                        state={state}
                        blockReason={blockReason}
                        onToggle={onSlotSelect}
                        basePrice={pricePerHour}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
        </div>
      )}

      <Legend />

      {/* Recommendations (same scores as before, now in a popover) */}
      {recommendedCount > 0 && recommended.length > 0 && (
        <div className="rounded-2xl bg-accent p-3.5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-orange" aria-hidden />
            Recommended for you ({recommendedCount})
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {recommended.map((slot) => (
              <li key={slot.id}>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-card px-3 text-xs font-semibold text-foreground shadow-soft"
                    >
                      {formatSlotRange(slot.startTime, slot.endTime)}
                      <Info className="size-3 text-muted-foreground" aria-hidden />
                      <span className="sr-only">: show recommendation scores</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent side="top" className="w-64 rounded-2xl p-4">
                    <p className="text-sm font-semibold">Recommendation scores</p>
                    <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                      <dt className="text-muted-foreground">History</dt>
                      <dd className="text-right">{asPercent(slot.slotRecommendation.factors?.history)}</dd>
                      <dt className="text-muted-foreground">Weather</dt>
                      <dd className="text-right">{asPercent(slot.slotRecommendation.factors?.weather)}</dd>
                      <dt className="text-muted-foreground">Peak hours</dt>
                      <dd className="text-right">{asPercent(slot.slotRecommendation.factors?.peak)}</dd>
                      <dt className="text-muted-foreground">Availability</dt>
                      <dd className="text-right">{asPercent(slot.slotRecommendation.factors?.availability)}</dd>
                      <dt className="font-semibold">Total combined</dt>
                      <dd className="text-right font-semibold">{Number(slot.slotRecommendation.score) || 0}%</dd>
                    </dl>
                  </PopoverContent>
                </Popover>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Selection summary */}
      {selectedSlots.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">
              {selectedSlots.length} {selectedSlots.length === 1 ? "slot" : "slots"} selected
            </p>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="h-8 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                Clear all
              </button>
            )}
          </div>
          <ul className="flex flex-wrap gap-2">
            {selectedSlots.map((slotKey) => {
              const [slotId, courtIdStr] = slotKey.split("-");
              const slot = timeSlots.find((s) => s.id === slotId);
              const courtId = Number(courtIdStr);
              const label = `Court ${courtId} · ${slot ? formatSlotRange(slot.startTime, slot.endTime) : ""}`;
              return (
                <li key={slotKey}>
                  <button
                    type="button"
                    onClick={() => onSlotSelect(slotId, courtId)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary pl-3 pr-2 text-xs font-semibold text-foreground hover:bg-secondary/70"
                    aria-label={`Remove ${label}`}
                  >
                    {label}
                    <X className="size-3.5 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
