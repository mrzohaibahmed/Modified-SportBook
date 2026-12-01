"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Info, Lock, RefreshCw, Sun, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { formatHourShort } from "@/lib/price-format";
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
const hourOf = (slot) => Number.parseInt(String(slot.startTime).split(":")[0], 10);

// Per-slot-per-court availability (same rules as before).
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

const DESCRIPTIONS = {
  open: "available, tap to select",
  selected: "selected, tap to remove",
  yours: "reserved by you",
  held: "being booked by another player right now",
  booked: "already booked",
  past: "this time has passed",
  unavailable: "not available",
};

function SlotPill({ slot, court, state, blockReason, onToggle, basePrice }) {
  const hour = hourOf(slot);
  const interactive = state === "open" || state === "selected" || state === "yours";
  const price = Number(slot.pricePerHour);
  const surge =
    interactive && Number(basePrice) > 0 && price > Number(basePrice)
      ? Math.round(((price - Number(basePrice)) / Number(basePrice)) * 100)
      : 0;
  const description = state === "blocked" ? `blocked: ${blockReason}` : DESCRIPTIONS[state];
  const strike = state === "booked" || state === "past" || state === "unavailable";

  const sub =
    state === "held" ? "Held" : state === "blocked" ? "Blocked" : state === "yours" ? "Yours" : surge > 0 ? `+${surge}%` : null;

  return (
    <button
      type="button"
      disabled={!interactive}
      aria-pressed={state === "selected"}
      aria-label={`${formatSlotRange(slot.startTime, slot.endTime)}, ${court.name}: ${description}${slot.isRecommendedSlot ? ", recommended" : ""}`}
      title={state === "blocked" ? `Blocked: ${blockReason}` : undefined}
      onClick={() => interactive && onToggle(slot.id, court.id)}
      className={cn(
        "relative grid h-12 min-w-0 place-items-center rounded-[14px] text-[15px] font-semibold leading-[1.1] transition-[transform,background-color,box-shadow] duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        state === "open" && "bg-slot-open-bg text-slot-open-fg active:scale-[0.97]",
        state === "selected" && "bg-orange text-navy shadow-[0_4px_14px_rgba(255,138,0,0.35)] active:scale-[0.97]",
        state === "yours" && "bg-orange/15 text-foreground ring-1 ring-inset ring-orange",
        (state === "held" || state === "blocked") && "cursor-not-allowed bg-slot-held-bg text-slot-held-fg",
        strike && "cursor-not-allowed bg-slot-fill text-slot-muted"
      )}
    >
      {slot.isRecommendedSlot && interactive && (
        <span className="absolute -right-1 -top-1.5 rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white dark:bg-white dark:text-navy">
          Best
        </span>
      )}
      <span>
        <span className={cn(strike && "line-through")}>{formatHourShort(hour)}</span>
        {sub && (
          <span className="flex items-center justify-center gap-0.5 text-[11px] font-semibold opacity-90">
            {(state === "held" || state === "blocked") && <Lock className="size-2.5" aria-hidden />}
            {sub}
          </span>
        )}
      </span>
    </button>
  );
}

function Legend() {
  const items = [
    { label: "Available", swatch: "bg-slot-open-bg ring-1 ring-inset ring-slot-open-fg" },
    { label: "Selected", swatch: "bg-orange" },
    { label: "Held or blocked", swatch: "bg-slot-held-bg" },
    { label: "Booked or past", swatch: "bg-slot-fill" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span className={cn("h-3.5 w-5 rounded-full", i.swatch)} aria-hidden />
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
  courtNoun = "Court",
}) {
  const labelId = useId();
  const [activeCourtId, setActiveCourtId] = useState(courts[0]?.id ?? 1);

  useEffect(() => {
    if (!courts.some((c) => c.id === activeCourtId) && courts[0]) setActiveCourtId(courts[0].id);
  }, [courts, activeCourtId]);

  const activeCourt = courts.find((c) => c.id === activeCourtId) || courts[0];

  const pickedPerCourt = useMemo(() => {
    const map = {};
    selectedSlots.forEach((k) => {
      const c = Number(k.split("-")[1]);
      map[c] = (map[c] || 0) + 1;
    });
    return map;
  }, [selectedSlots]);

  const groups = useMemo(
    () =>
      GROUPS.map((g) => {
        const slots = timeSlots.filter((s) => {
          const h = hourOf(s);
          return h >= g.from && h <= g.to;
        });
        return { ...g, slots, allPast: slots.length > 0 && slots.every((s) => s.isPastSlot) };
      }).filter((g) => g.slots.length > 0),
    [timeSlots]
  );

  const hasSurge = timeSlots.some((s) => !s.isPastSlot && Number(s.pricePerHour) > Number(pricePerHour));
  const hiddenPastGroups = groups.filter((g) => g.allPast).length;
  const recommended = timeSlots.filter((s) => s.isRecommendedSlot && s.slotRecommendation && !s.isPastSlot);

  if (!timeSlots.length) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-9 w-full rounded-[10px]" />
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-[14px]" />
          ))}
        </div>
        <span className="sr-only">Loading times…</span>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-3.5">
      {/* Court switcher: iOS segmented control */}
      {courts.length > 1 && (
        <div>
          <span id={labelId} className="sr-only">
            {courtNoun}
          </span>
          <div
            role="tablist"
            aria-labelledby={labelId}
            className="no-scrollbar relative flex overflow-x-auto rounded-[10px] bg-control p-0.5"
          >
            {courts.map((court) => {
              const active = court.id === activeCourt?.id;
              const picked = pickedPerCourt[court.id] || 0;
              return (
                <button
                  key={court.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCourtId(court.id)}
                  className={cn(
                    "relative min-h-[34px] min-w-[76px] flex-1 rounded-lg px-2 text-sm font-semibold transition-all",
                    active ? "bg-card text-foreground shadow-[0_2px_6px_rgba(0,0,0,0.1)]" : "text-foreground/80"
                  )}
                >
                  {courtNoun} {court.id}
                  {picked > 0 && (
                    <span className="ml-1.5 inline-flex size-[18px] items-center justify-center rounded-full bg-orange align-[1px] text-[10px] font-bold text-navy">
                      {picked}
                      <span className="sr-only"> selected</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {hasSurge && (
        <div className="flex gap-2.5 rounded-2xl bg-card p-3.5 text-sm text-muted-foreground shadow-soft">
          <Sun className="mt-0.5 size-[18px] shrink-0 text-orange" aria-hidden />
          <p>
            <span className="font-semibold text-foreground">Same-day pricing.</span> Some peak slots are priced higher
            today.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-slot-open opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-slot-open" />
          </span>
          {isRefreshing ? "Updating availability…" : "Live availability"}
        </p>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            <RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin motion-reduce:animate-none")} aria-hidden />
            Refresh
          </button>
        )}
      </div>

      {activeCourt && (
        <div role="tabpanel" aria-label={`${activeCourt.name} times`} className="space-y-1">
          {hiddenPastGroups > 0 && <p className="text-xs text-muted-foreground">Earlier times today have passed.</p>}
          {groups
            .filter((g) => !g.allPast)
            .map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h4 className="mb-2 mt-1.5 text-[13px] font-semibold text-muted-foreground">{group.label}</h4>
                <div className="grid grid-cols-3 gap-2 pt-1.5">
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

      {recommendedCount > 0 && recommended.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground underline decoration-orange decoration-2 underline-offset-4"
            >
              <Info className="size-3.5" aria-hidden />
              Why some slots are marked Best
            </button>
          </PopoverTrigger>
          <PopoverContent side="top" className="w-72 rounded-2xl p-4">
            <p className="text-sm font-semibold">Recommendation scores</p>
            <div className="mt-2 max-h-64 space-y-3 overflow-y-auto">
              {recommended.map((slot) => (
                <dl key={slot.id} className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-xs">
                  <dt className="col-span-2 font-semibold">{formatSlotRange(slot.startTime, slot.endTime)}</dt>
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
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {selectedSlots.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {selectedSlots.map((slotKey) => {
            const [slotId, courtIdStr] = slotKey.split("-");
            const slot = timeSlots.find((s) => s.id === slotId);
            const courtId = Number(courtIdStr);
            const label = `${courtNoun} ${courtId} · ${slot ? formatSlotRange(slot.startTime, slot.endTime) : ""}`;
            return (
              <button
                key={slotKey}
                type="button"
                onClick={() => onSlotSelect(slotId, courtId)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-card pl-3 pr-2 text-xs font-semibold text-foreground shadow-soft"
                aria-label={`Remove ${label}`}
              >
                {label}
                <X className="size-3.5 text-muted-foreground" aria-hidden />
              </button>
            );
          })}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="h-8 rounded-full px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}
