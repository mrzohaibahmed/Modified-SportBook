"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useAuth } from "../../../contexts/auth-context";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { TimeSlotSelector } from "@/components/booking/time-slot-selector";
import { BookingForm } from "@/components/booking/booking-form";
import { DateStrip } from "@/components/booking/date-strip";
import { PaymentSheet } from "@/components/booking/payment-sheet";
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal";
import { GroundReviews } from "@/components/ground/ground-reviews";
import { MobileNavBar, CircleButton } from "@/components/layout/mobile-nav-bar";
import { CalendarDays, ChevronLeft, CreditCard, Images, MapPin, Navigation, SearchX, Share } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getLocalDateString,
  getFirstBookableHourForDate,
  parseSlotStartHour,
  isValidCalendarYMD,
  isValidBookableYMD,
  getMaxBookableDateString,
  formatYMDForDisplay,
} from "@/lib/booking-datetime";
import { formatPrice, formatPriceShort } from "@/lib/price-format";
import { showError, showSuccess, showWarning } from "@/lib/toast";
import { apiFetch, authFetch } from "@/lib/api-client";

const GroundLocationMap = dynamic(() => import("@/components/ground/ground-location-map"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

function resolveDisplayPricePerHour(pricing, bookingDate, ground, todayStr) {
  const base = pricing?.basePrice ?? ground?.basePrice ?? ground?.price;
  if (
    ground?.dynamic &&
    bookingDate === todayStr &&
    pricing?.isDynamic &&
    typeof pricing.pricePerHour === "number"
  ) {
    return pricing.pricePerHour;
  }
  return base;
}

export default function BookingPage() {
  const { user, logout, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const groundId = params.groundId;
  const resumeReservationGroupId = (searchParams.get("reservationGroupId") || "").trim();
  const resumeDate = (searchParams.get("date") || "").trim();
  const resumeStep = (searchParams.get("step") || "").trim();
  const DRAFT_STORAGE_PREFIX = "sportsbook:bookingDraft";
  const SESSION_STORAGE_PREFIX = "sportsbook:bookingSession";
  const draftStorageKey = user?.uid && groundId ? `${DRAFT_STORAGE_PREFIX}:${user.uid}:${groundId}` : null;
  const sessionStorageKey = user?.uid ? `${SESSION_STORAGE_PREFIX}:${user.uid}` : null;
  const [isRedirecting, setIsRedirecting] = useState(false);
  const hasRedirected = useRef(false);
  const hasRestoredDraft = useRef(false);

  const [ground, setGround] = useState(null);
  const [isLoadingGround, setIsLoadingGround] = useState(true);
  const [selectedDate, setSelectedDate] = useState("");
  const [timeSlots, setTimeSlots] = useState([]);
  const [courts, setCourts] = useState([]);
  const [blockedSlots, setBlockedSlots] = useState([]);
  const [activeReservations, setActiveReservations] = useState([]); // non-expired Reservation docs
  const [dateBookings, setDateBookings] = useState([]);
  const [recommendedSlots, setRecommendedSlots] = useState([]);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Multi-select state
  const [selectedSlots, setSelectedSlots] = useState([]); // elements like "12-2" -> slotId-courtId
  const [selectedCourts, setSelectedCourts] = useState([]); // unique court ids
  const [currentStep, setCurrentStep] = useState("date");
  const [reservationGroupId, setReservationGroupId] = useState("");
  const [bookingId, setBookingId] = useState(null);
  const [displayPricePerHour, setDisplayPricePerHour] = useState(null);
  // UI-only state for the redesigned page
  const [isProceeding, setIsProceeding] = useState(false);
  // Can this ground be paid for online? null = unknown/still checking (don't block).
  const [acceptsOnlinePayments, setAcceptsOnlinePayments] = useState(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const todayStr = getLocalDateString();
  const shownRecommendationSignatureRef = useRef("");
  // Availability loader bookkeeping: ignore results from superseded loads,
  // skip auto-refresh while a load is still running, and keep the last
  // recommendations so "Best" badges don't flicker between refreshes.
  const loadSeqRef = useRef(0);
  const loadInFlightRef = useRef(false);
  const recCacheRef = useRef({ date: "", map: new Map() });
  const maxBookableDateStr = getMaxBookableDateString();

  const bookingSearchFromState = ({ step, date, reservationId }) => {
    const qp = new URLSearchParams();
    if (date) qp.set("date", date);
    if (step && step !== "date") qp.set("step", step);
    if (reservationId && (step === "slot" || step === "form")) qp.set("reservationGroupId", reservationId);
    const q = qp.toString();
    return q ? `?${q}` : "";
  };

  // Browser/tab back button handling:
  // - If user is on the FIRST step (date), back should go to Grounds list (not Home).
  useEffect(() => {
    const onPopState = () => {
      try {
        if (currentStep === "date") {
          router.replace("/grounds");
        }
      } catch {
        // ignore
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [currentStep, router]);

  // Keep step in the URL so browser Back/Forward moves within the booking flow (not to Home).
  useEffect(() => {
    if (authLoading || !ground?.id) return;
    const step = (searchParams.get("step") || "").trim();
    const urlDate = (searchParams.get("date") || "").trim();
    const urlRid = (searchParams.get("reservationGroupId") || "").trim();

    if (urlDate && isValidBookableYMD(urlDate, todayStr)) {
      setSelectedDate(urlDate);
    }
    if (urlRid) {
      setReservationGroupId(urlRid);
    }

    if (step === "form") setCurrentStep("form");
    else if (step === "slot") setCurrentStep("slot");
    else setCurrentStep("date");
  }, [searchParams, authLoading, ground?.id]);

  const logRecommendationInteraction = async ({
    action,
    recommended = [],
    chosenSlot,
    metadata = {},
  }) => {
    if (!user?.uid || !ground?.id || !selectedDate) return;

    try {
      await authFetch("/api/recommendations/interactions", {
        method: "POST",
        body: JSON.stringify({
          playerId: user.uid,
          groundId: ground.id,
          date: selectedDate,
          action,
          recommendedSlots: recommended,
          chosenSlot,
          metadata,
        }),
      });
    } catch {
      // Non-blocking analytics call.
    }
  };

  // While the user is on the form step, keep the reservation alive in the background.
  useEffect(() => {
    if (currentStep !== "form") return;
    if (!reservationGroupId) return;
    if (!ground?.id) return;
    if (!selectedDate) return;
    if (!selectedSlots.length) return;
    // Wait for computed grid slots so we can re-hold with correct start/end times.
    if (!timeSlots?.length) return;

    const id = setInterval(() => {
      try {
        const slotsToHold = selectedSlots.map((slotKey) => {
          const [slotId, courtIdStr] = slotKey.split("-");
          const courtId = Number(courtIdStr);
          const slot = timeSlots.find((s) => s.id === slotId);
          return { startTime: slot?.startTime, endTime: slot?.endTime, court: courtId };
        });
        authFetch("/api/reservations/hold", {
          method: "POST",
          body: JSON.stringify({
            playerId: user.uid,
            groundId: ground.id,
            date: selectedDate,
            slots: slotsToHold,
            reservationGroupId,
            ttlSeconds: 5 * 60,
          }),
        }).catch(() => {});
      } catch {
        // ignore
      }
    }, 60_000);

    return () => clearInterval(id);
  }, [currentStep, reservationGroupId, ground?.id, selectedDate, selectedSlots, timeSlots, user?.uid]);

  // Live editable reservation sync while user is on slot step:
  // NOTE: We intentionally do NOT reserve slots during Step 2 selection.
  // Slots are only reserved when the user proceeds to Step 3 (Booking Details).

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
            latitude: g.latitude,
            longitude: g.longitude,
            price: g.pricePerHour,
            basePrice: g.pricePerHour,
            sportType: g.sportType,
            courts: g.numberOfCourts,
            images: g.images || ["/placeholder.svg"],
            rating: g.rating || 0,
          };

          // Check if owner has dynamic pricing enabled (display updates when a date is selected)
          try {
            const pricingRes = await fetch(`/api/pricing/ground?groundId=${g._id}`);
            if (pricingRes.ok) {
              const pricing = await pricingRes.json();
              if (pricing.isDynamic) {
                transformed.dynamic = true;
              }
            }
          } catch (e) {
            console.error("Failed to load dynamic pricing for ground", e);
          }

          setGround(transformed);
          setDisplayPricePerHour(g.pricePerHour);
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

  // Whether the owner can receive payments yet. Loaded alongside the ground
  // so players see "not bookable online yet" before picking slots, instead
  // of an error at checkout.
  useEffect(() => {
    if (!groundId) return;
    let cancelled = false;
    fetch(`/api/grounds/payment-status?groundId=${encodeURIComponent(groundId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && typeof data?.acceptsOnlinePayments === "boolean") {
          setAcceptsOnlinePayments(data.acceptsOnlinePayments);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [groundId]);

  // Update header price when the player picks a date: dynamic for today, base for future dates.
  useEffect(() => {
    if (!ground?.id) return;
    const bookingDate = String(selectedDate || "").trim();
    if (!bookingDate || !isValidBookableYMD(bookingDate, todayStr)) {
      setDisplayPricePerHour(ground.basePrice ?? ground.price);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const pricingRes = await fetch(
          `/api/pricing/ground?groundId=${encodeURIComponent(ground.id)}&date=${encodeURIComponent(bookingDate)}`
        );
        if (!pricingRes.ok || cancelled) return;
        const pricing = await pricingRes.json();
        if (cancelled) return;
        setDisplayPricePerHour(resolveDisplayPricePerHour(pricing, bookingDate, ground, todayStr));
      } catch {
        if (!cancelled) {
          setDisplayPricePerHour(ground.basePrice ?? ground.price);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedDate, ground?.id, ground?.basePrice, ground?.price, todayStr]);

  // Persist booking draft so navigation doesn't wipe progress.
  useEffect(() => {
    if (!draftStorageKey) return;
    try {
      const shouldClear = !selectedDate && currentStep === "date" && !reservationGroupId && selectedSlots.length === 0;
      if (shouldClear) {
        localStorage.removeItem(draftStorageKey);
        if (sessionStorageKey) localStorage.removeItem(sessionStorageKey);
        return;
      }
      const payload = {
        groundId,
        selectedDate,
        currentStep,
        reservationGroupId,
        selectedSlots,
        updatedAt: Date.now(),
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(payload));
      if (sessionStorageKey) {
        localStorage.setItem(sessionStorageKey, JSON.stringify(payload));
      }
    } catch {
      // Ignore localStorage issues (e.g. blocked cookies/incognito).
    }
  }, [draftStorageKey, sessionStorageKey, groundId, selectedDate, currentStep, reservationGroupId, selectedSlots]);

  // Restore booking draft on page return (and validate active reservation group).
  useEffect(() => {
    const restore = async () => {
      if (!draftStorageKey) return;
      if (authLoading) return;
      if (isLoadingGround) return;
      if (!ground?.id) return;
      if (hasRestoredDraft.current) return;
      hasRestoredDraft.current = true;

      try {
        const rawDraft = localStorage.getItem(draftStorageKey);
        const parsedDraft = rawDraft ? JSON.parse(rawDraft) : null;
        const rawSession = sessionStorageKey ? localStorage.getItem(sessionStorageKey) : null;
        const parsedSession = rawSession ? JSON.parse(rawSession) : null;
        const sessionForThisGround =
          parsedSession && String(parsedSession.groundId || "") === String(ground.id || "");
        const draft = parsedDraft && parsedDraft?.selectedDate
          ? parsedDraft
          : sessionForThisGround && (parsedSession?.selectedDate || parsedSession?.reservationGroupId)
          ? parsedSession
          : resumeReservationGroupId
          ? {
              selectedDate: resumeDate || "",
              currentStep: resumeStep || "slot",
              reservationGroupId: resumeReservationGroupId,
              selectedSlots: [],
            }
          : null;

        if (!draft?.selectedDate && !draft?.reservationGroupId) return;

        let urlSyncDate = draft.selectedDate || "";
        let urlSyncStep = draft.currentStep || "date";
        let urlSyncRid = draft.reservationGroupId || "";

        if (draft.selectedDate) setSelectedDate(draft.selectedDate);
        setSelectedSlots(Array.isArray(draft.selectedSlots) ? draft.selectedSlots : []);
        setCurrentStep(draft.currentStep || "date");
        setReservationGroupId(draft.reservationGroupId || "");

        // If we have a reservation group, validate it and rebuild selected slots from server.
        if (draft.reservationGroupId) {
          const groupRes = await authFetch(
            `/api/reservations/group?reservationGroupId=${encodeURIComponent(draft.reservationGroupId)}&playerId=${encodeURIComponent(
              user.uid
            )}&groundId=${encodeURIComponent(ground.id)}&date=${encodeURIComponent(draft.selectedDate)}`
          );

          if (groupRes.ok) {
            const data = await groupRes.json().catch(() => ({}));
            const rebuiltSelectedSlots = Array.isArray(data.slots)
              ? data.slots.map((s) => `${parseSlotStartHour(s.startTime)}-${s.court}`)
              : [];
            setReservationGroupId(data.reservationGroupId || draft.reservationGroupId);
            setSelectedSlots(rebuiltSelectedSlots);
            // If no saved step exists, fallback to slot step.
            if (!draft.currentStep) setCurrentStep("slot");
            // If the group is valid but no slots exist, reset.
            if (rebuiltSelectedSlots.length === 0) {
              setCurrentStep("date");
              setSelectedDate("");
              urlSyncDate = "";
              urlSyncStep = "date";
              urlSyncRid = "";
            } else {
              urlSyncRid = data.reservationGroupId || draft.reservationGroupId;
              urlSyncStep = draft.currentStep || "slot";
              urlSyncDate = draft.selectedDate || "";
            }
          } else {
            // Reservation expired (or was consumed). Clear the draft.
            localStorage.removeItem(draftStorageKey);
            if (sessionStorageKey) localStorage.removeItem(sessionStorageKey);
            setReservationGroupId("");
            setSelectedSlots([]);
            setCurrentStep("date");
            setSelectedDate("");
            urlSyncDate = "";
            urlSyncStep = "date";
            urlSyncRid = "";
          }
        }

        router.replace(`/booking/${groundId}${bookingSearchFromState({ step: urlSyncStep, date: urlSyncDate, reservationId: urlSyncRid })}`);
      } catch {
        // Ignore restore failures and start fresh.
      }
    };

    restore();
  }, [draftStorageKey, sessionStorageKey, authLoading, isLoadingGround, ground?.id, user?.uid, resumeReservationGroupId, resumeDate, resumeStep, groundId, router]);

  // Generate time slots and fetch blocked slots when date is selected.
  // Availability (blocks, bookings, holds) and pricing are fetched in parallel
  // and shown as soon as they arrive; slot recommendations (which can depend
  // on a slow weather lookup) are merged in afterwards, so they never hold
  // the slot grid up.
  const generateTimeSlotsAndFetchBlocks = async (force = false, dateOverride) => {
    const bookingDate = dateOverride ?? selectedDate;
    if (!bookingDate || !groundId) return;

    const seq = ++loadSeqRef.current;
    const isLatest = () => seq === loadSeqRef.current;
    loadInFlightRef.current = true;
    setIsRefreshing(true);
    const cacheMode = force ? "no-cache" : "default";

    // Start everything at once.
    const blockedReq = fetch(`/api/timeblocks?groundId=${groundId}&date=${bookingDate}`, { cache: cacheMode });
    const bookingsReq = fetch(
      `/api/bookings/occupied?groundId=${encodeURIComponent(groundId)}&date=${encodeURIComponent(bookingDate)}`,
      { cache: cacheMode }
    );
    // Active temporary reservation holds (real-time slot locking). Sent with
    // the caller's token so the server can tell us which holds are ours
    // without revealing other players' ids.
    const reservationsReq = apiFetch(`/api/reservations/active?groundId=${groundId}&date=${bookingDate}`, {
      cache: cacheMode,
    });
    const pricingReq = fetch(
      `/api/pricing/ground?groundId=${encodeURIComponent(groundId)}&date=${encodeURIComponent(bookingDate)}`,
      { cache: cacheMode }
    )
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    const recommendationsReq = apiFetch(
      `/api/recommendations/slots?groundId=${encodeURIComponent(groundId)}&date=${encodeURIComponent(
        bookingDate
      )}&playerId=${encodeURIComponent(user?.uid || "")}`,
      { cache: cacheMode }
    )
      .then((res) => (res.ok ? res.json().catch(() => ({})) : {}))
      .then((payload) => (Array.isArray(payload?.slots) ? payload.slots.filter((slot) => slot?.isRecommended) : []))
      .catch(() => []);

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

      const [blockedRes, bookingsRes, reservationsRes] = await Promise.all([blockedReq, bookingsReq, reservationsReq]);
      const blockedSlotsPayload = blockedRes.ok ? await blockedRes.json() : [];
      const bookings = bookingsRes.ok ? await bookingsRes.json() : [];
      const todayBookings = bookings.filter((b) => b.date === bookingDate && b.status !== "cancelled");
      const reservationsPayload = reservationsRes.ok ? await reservationsRes.json().catch(() => ({})) : {};
      const reservations = Array.isArray(reservationsPayload?.reservations) ? reservationsPayload.reservations : [];

      if (!isLatest()) return;
      setBlockedSlots(blockedSlotsPayload);
      setDateBookings(todayBookings);
      setActiveReservations(reservations);

      // Group reservations by their time window for fast lookup while rendering the grid.
      const reservationsByTimeKey = {};
      reservations.forEach((r) => {
        const key = `${r.startTime}|${r.endTime}`;
        if (!reservationsByTimeKey[key]) reservationsByTimeKey[key] = [];
        reservationsByTimeKey[key].push(r);
      });

      const firstBookableHour = getFirstBookableHourForDate(bookingDate);
      const selectedIsToday = bookingDate === getLocalDateString();

      // Update time slots based on per-court availability
      const numCourts = ground?.courts || 0;
      const updatedTimeSlots = allTimeSlots.map(slot => {
        // Blocks for this time
        const blockedForTime = blockedSlotsPayload.filter(block =>
          block.startTime === slot.startTime && block.endTime === slot.endTime
        );
        const blockedCourts = new Set(blockedForTime.map(b => b.court));
        const blockedReasonsByCourt = blockedForTime.reduce((acc, block) => {
          if (typeof block?.court === "number") {
            acc[block.court] = block.reason || "Not available";
          }
          return acc;
        }, {});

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

        // Reservations split into:
        // - reservedCourtsByOthers: must be treated as unavailable for this user
        // - reservedCourtsByYou: you can still keep/select your own reserved slots
        const reservationsForTime = reservationsByTimeKey[`${slot.startTime}|${slot.endTime}`] || [];
        const reservedCourtsByYou = new Set();
        const reservedCourtsByOthers = new Set();
        reservationsForTime.forEach((r) => {
          if (user?.uid && r.playerId === user.uid) reservedCourtsByYou.add(r.court);
          else reservedCourtsByOthers.add(r.court);
        });

        const slotHour = parseSlotStartHour(slot.startTime);
        const isPastSlot = selectedIsToday && slotHour < firstBookableHour;

        let freeCourts = 0;
        if (!isPastSlot) {
          for (let c = 1; c <= numCourts; c++) {
            if (!blockedCourts.has(c) && !bookedCourts.has(c) && !reservedCourtsByOthers.has(c)) freeCourts++;
          }
        }

        const isAnyBlocked = blockedForTime.length > 0;

        return {
          ...slot,
          isPastSlot,
          isAvailable: !isPastSlot && freeCourts > 0,
          isBlocked: isAnyBlocked && freeCourts === 0,
          blockReason: isAnyBlocked ? blockedForTime[0]?.reason : undefined,
          blockedReasonsByCourt,
          blockedCourts: Array.from(blockedCourts), // Store which courts are blocked
          bookedCourts: Array.from(bookedCourts), // Store which courts are booked
          reservedCourtsByYou: Array.from(reservedCourtsByYou),
          reservedCourtsByOthers: Array.from(reservedCourtsByOthers),
        };
      });

      // Pricing: per-slot prices for the selected date.
      const pricing = await pricingReq;
      if (!isLatest()) return;
      let slotPrices = {};
      if (pricing) {
        if (pricing.slotPrices && typeof pricing.slotPrices === "object") {
          slotPrices = pricing.slotPrices;
        }
        setDisplayPricePerHour(resolveDisplayPricePerHour(pricing, bookingDate, ground, todayStr));
      }

      // Until fresh recommendations arrive, keep the last ones for this date
      // so the "Best" badges don't flicker on every auto-refresh.
      const previousRecs = recCacheRef.current.date === bookingDate ? recCacheRef.current.map : new Map();
      const withRecommendation = (slot, map) => {
        const recommendation = map.get(`${slot.startTime}|${slot.endTime}`) || null;
        return { ...slot, slotRecommendation: recommendation, isRecommendedSlot: !!recommendation };
      };

      const pricedTimeSlots = updatedTimeSlots.map((slot) =>
        withRecommendation(
          { ...slot, pricePerHour: slotPrices[slot.startTime] ?? ground?.basePrice ?? ground?.price },
          previousRecs
        )
      );

      setTimeSlots(pricedTimeSlots);
      setLastUpdateTime(new Date());
      setIsRefreshing(false);

      // Recommendations: merged in when they arrive.
      const recommendedRows = await recommendationsReq;
      if (!isLatest()) return;
      const recommendationMap = new Map(
        recommendedRows.map((slot) => [
          `${slot.startTime}|${slot.endTime}`,
          {
            score: slot.score,
            factors: slot.factors,
            reason: slot.reason,
          },
        ])
      );
      recCacheRef.current = { date: bookingDate, map: recommendationMap };
      setTimeSlots((prev) => prev.map((slot) => withRecommendation(slot, recommendationMap)));

      const compactRecommended = recommendedRows.map((slot) => ({
        startTime: slot.startTime,
        score: slot.score,
      }));
      setRecommendedSlots(compactRecommended);

      const shownSignature = `${bookingDate}:${compactRecommended
        .map((slot) => slot.startTime)
        .sort()
        .join(",")}`;
      if (
        compactRecommended.length > 0 &&
        shownSignature !== shownRecommendationSignatureRef.current
      ) {
        shownRecommendationSignatureRef.current = shownSignature;
        logRecommendationInteraction({
          action: "shown",
          recommended: compactRecommended,
          metadata: { source: "booking-page" },
        });
      }
    } catch (error) {
      if (!isLatest()) return;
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
      setActiveReservations([]);
      setRecommendedSlots([]);
    } finally {
      if (isLatest()) {
        setIsRefreshing(false);
        loadInFlightRef.current = false;
      }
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
        // Don't stack requests if the previous refresh is still running.
        if (loadInFlightRef.current) return;
        generateTimeSlotsAndFetchBlocks(true);
      }, 5000); // Refresh every 5 seconds

      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, selectedDate, groundId, user?.uid]);

  // Function to handle manual refresh
  const handleManualRefresh = () => {
    console.log("🔄 Manual refresh triggered");
    generateTimeSlotsAndFetchBlocks(true);
  };

  useEffect(() => {
    generateTimeSlotsAndFetchBlocks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, groundId, ground?.courts, user?.uid]);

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

      const reservationsForTime = activeReservations.filter(
        (r) => r.startTime === slot.startTime && r.endTime === slot.endTime
      );
      const reservedCourtsByOthers = new Set(
        reservationsForTime
          .filter((r) => !user?.uid || r.playerId !== user.uid)
          .map((r) => r.court)
      );

      const isAvailable =
        !blockedCourts.has(courtId) &&
        !bookedCourts.has(courtId) &&
        !reservedCourtsByOthers.has(courtId);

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
  }, [selectedSlots, timeSlots, blockedSlots, dateBookings, activeReservations, ground, currentStep, user?.uid]);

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
      showWarning("Log in from user account to proceed booking");
      // Use window.location.replace for a hard redirect that can't be cancelled
      window.location.replace("/owner-dashboard");
    }
  }, [user, router, authLoading]);

  // Early returns after hooks
  if (authLoading || !user || isRedirecting) {
    return <BookingPageSkeleton user={user} logout={logout} />;
  }

  // Prevent ground owners from accessing booking page (double check)
  if (user.role === "owner") {
    return null;
  }

  if (isLoadingGround) {
    return <BookingPageSkeleton user={user} logout={logout} />;
  }

  if (!ground) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header user={user} onLogout={logout} />
        <main id="main" className="app-container flex flex-1 items-center justify-center py-16">
          <EmptyState
            icon={SearchX}
            title="Ground not found"
            description="This ground may have been removed or is no longer listed."
            action={<Button onClick={() => router.push("/grounds")}>Browse grounds</Button>}
            className="w-full max-w-md"
          />
        </main>
        <Footer />
      </div>
    );
  }

  // Date strip: picking a date on the first step continues straight to times.
  const handleDateSelect = async (dateArg) => {
    const raw = String((typeof dateArg === "string" ? dateArg : selectedDate) || "").trim();
    if (!raw) return;
    if (!isValidBookableYMD(raw, todayStr)) {
      showWarning("Please select a date from today up to 30 days ahead.");
      return;
    }
    setSelectedDate(raw);
    await generateTimeSlotsAndFetchBlocks(true, raw);
    router.push(
      `/booking/${groundId}${bookingSearchFromState({
        step: "slot",
        date: raw,
        reservationId: reservationGroupId || "",
      })}`
    );
    setCurrentStep("slot");
  };

  // Multi-select handler: toggles slot-court selection
  const handleSlotSelect = (slotId, courtId) => {
    const slot = timeSlots.find((s) => s.id === slotId);
    const recommendation = slot?.slotRecommendation;
    const slotKey = `${slotId}-${courtId}`;
    const isSelecting = !selectedSlots.includes(slotKey);

    if (isSelecting && recommendation && slot?.startTime) {
      logRecommendationInteraction({
        action: "selected",
        recommended: recommendedSlots,
        chosenSlot: {
          startTime: slot.startTime,
          court: Number(courtId),
          score: recommendation.score,
          factors: recommendation.factors,
        },
        metadata: { source: "booking-page" },
      });
    }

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

      const response = await apiFetch(
        `/api/availability?groundId=${ground.id}&date=${selectedDate}&startTime=${slot.startTime}&court=${courtId}&playerId=${encodeURIComponent(
          user.uid
        )}`
      );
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
        showWarning("One of your selected slots is no longer available. Please refresh selections.")
        const event = new Event('refreshTimeSlots');
        window.dispatchEvent(event);
        setCurrentStep("slot");
        return;
      }
    }

    // Hold the selected slots (temporary reservation) before moving forward.
    let nextReservationGroupId = reservationGroupId;
    try {
      const slotsToHold = selectedSlots.map((slotKey) => {
        const [slotId, courtIdStr] = slotKey.split("-");
        const courtId = Number(courtIdStr);
        const slot = timeSlots.find((s) => s.id === slotId);
        return { startTime: slot?.startTime, endTime: slot?.endTime, court: courtId };
      });

      const holdRes = await authFetch("/api/reservations/hold", {
        method: "POST",
        body: JSON.stringify({
          playerId: user.uid,
          groundId: ground.id,
          date: selectedDate,
          slots: slotsToHold,
          reservationGroupId: reservationGroupId || undefined,
        }),
      });

      if (!holdRes.ok) {
        const err = await holdRes.json().catch(() => ({}));
        showWarning(err.message || "Some selected slots are no longer available. Please re-select.");
        const event = new Event("refreshTimeSlots");
        window.dispatchEvent(event);
        setCurrentStep("slot");
        return;
      }

      const held = await holdRes.json().catch(() => ({}));
      if (held?.reservationGroupId) {
        nextReservationGroupId = held.reservationGroupId;
        setReservationGroupId(held.reservationGroupId);
      }
    } catch (e) {
      console.error("Failed to hold slots:", e);
      showWarning("Failed to reserve slots. Please try again.");
      return;
    }

    router.push(
      `/booking/${groundId}${bookingSearchFromState({
        step: "form",
        date: selectedDate,
        reservationId: nextReservationGroupId || "",
      })}`
    );
    setCurrentStep("form");
  };

  const handleBackFromForm = () => {
    if (!selectedDate) return;
    // Release the hold when returning to Step 2 so the slots become free for everyone again.
    if (reservationGroupId && user?.uid) {
      authFetch("/api/reservations/release", {
        method: "POST",
        body: JSON.stringify({ reservationGroupId, playerId: user.uid }),
        keepalive: true,
      }).catch(() => {});
    }
    setReservationGroupId("");
    // Replace (don't push) so we don't duplicate the slot step in history, and it still works when
    // the user opened Checkout in the same tab (Back would otherwise return to Stripe/home).
    router.replace(
      `/booking/${groundId}${bookingSearchFromState({
        step: "slot",
        date: selectedDate,
        reservationId: "",
      })}`
    );
    setCurrentStep("slot");
  };

  const handleCancelToDateStep = () => {
    // Release the hold when returning to Step 1 so the slots become free for everyone again.
    if (reservationGroupId && user?.uid) {
      authFetch("/api/reservations/release", {
        method: "POST",
        body: JSON.stringify({ reservationGroupId, playerId: user.uid }),
        keepalive: true,
      }).catch(() => {});
    }
    setSelectedSlots([]);
    setSelectedCourts([]);
    setReservationGroupId("");
    setCurrentStep("date");
    router.replace(`/booking/${groundId}`);
  };

  const handleExitBookingToGrounds = () => {
    try {
      if (draftStorageKey) localStorage.removeItem(draftStorageKey);
      if (sessionStorageKey) localStorage.removeItem(sessionStorageKey);
    } catch {
      // ignore
    }
    setReservationGroupId("");
    setSelectedSlots([]);
    setSelectedCourts([]);
    setSelectedDate("");
    setCurrentStep("date");
    router.push("/grounds");
  };

  // Booking submission for multiple selected slots - now goes through Stripe Checkout
  const handleSubmitBooking = async (bookingData) => {
    try {
      if (!selectedSlots.length || !ground) return;

      // Refresh the reservation TTL right before starting payment.
      // (Keeps UX stable if user spends time on the form.)
      try {
        const slotsToHold = selectedSlots.map((slotKey) => {
          const [slotId, courtIdStr] = slotKey.split("-");
          const courtId = Number(courtIdStr);
          const slot = timeSlots.find((s) => s.id === slotId);
          return { startTime: slot?.startTime, endTime: slot?.endTime, court: courtId };
        });
        await authFetch("/api/reservations/hold", {
          method: "POST",
          body: JSON.stringify({
            playerId: user.uid,
            groundId: ground.id,
            date: selectedDate,
            slots: slotsToHold,
            reservationGroupId: reservationGroupId || undefined,
          }),
        }).catch(() => {});
      } catch {
        // ignore; server-side validation will still protect against conflicts
      }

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

      const response = await authFetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          playerId: user.uid,
          ownerId: ground.ownerId || "",
          groundId: ground.id,
          date: selectedDate,
          items: bookingItems,
          meta: bookingData || {},
          reservationGroupId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error || errorData.message || 'Failed to start payment. Please try again.';
        const details = errorData.details ? `\n\nDetails: ${errorData.details}` : '';
        console.error('❌ Stripe Checkout Error:', errorData);
        showError(errorMsg);
        return;
      }

      const payload = await response.json().catch(() => ({}));
      if (payload.url) {
        const selectedRecommended = selectedSlots
          .map((selectedSlotKey) => {
            const [slotId, courtIdStr] = selectedSlotKey.split("-");
            const courtId = Number(courtIdStr);
            const slot = timeSlots.find((s) => s.id === slotId);
            const recommendation = slot?.slotRecommendation;
            if (!slot?.startTime || !recommendation) return null;
            return {
              startTime: slot.startTime,
              court: courtId,
              score: recommendation.score,
              factors: recommendation.factors,
            };
          })
          .filter(Boolean);

        if (selectedRecommended.length > 0) {
          logRecommendationInteraction({
            action: "booked",
            recommended: recommendedSlots,
            chosenSlot: selectedRecommended[0],
            metadata: {
              source: "booking-page",
              selectedRecommendedCount: selectedRecommended.length,
            },
          });
        }

        // Redirect to Stripe Checkout
        window.location.href = payload.url;
      } else {
        showError("Failed to start Stripe Checkout.")
      }
    } catch (e) {
      console.error('Stripe checkout failed', e);
      showError("Failed to start payment. Please try again.")
    }
  };

  // Releases a hold (if any) exactly like the existing back/cancel handlers.
  const releaseHoldIfAny = () => {
    if (reservationGroupId && user?.uid) {
      authFetch("/api/reservations/release", {
        method: "POST",
        body: JSON.stringify({ reservationGroupId, playerId: user.uid }),
        keepalive: true,
      }).catch(() => {});
    }
  };

  // Date strip while already choosing times: switch day and start a fresh selection.
  const handleChangeDate = (nextDate) => {
    if (!nextDate || nextDate === selectedDate) return;
    if (!isValidBookableYMD(nextDate, todayStr)) return;
    releaseHoldIfAny();
    setSelectedSlots([]);
    setSelectedCourts([]);
    setReservationGroupId("");
    setSelectedDate(nextDate);
    setCurrentStep("slot");
    router.replace(
      `/booking/${groundId}${bookingSearchFromState({ step: "slot", date: nextDate, reservationId: "" })}`
    );
  };

  const handlePickDate = (ymd) => {
    if (currentStep === "date") handleDateSelect(ymd);
    else handleChangeDate(ymd);
  };

  const handleClearSelection = () => {
    releaseHoldIfAny();
    setReservationGroupId("");
    setSelectedSlots([]);
    setSelectedCourts([]);
  };

  const handleLeaveToGrounds = () => {
    releaseHoldIfAny();
    handleExitBookingToGrounds();
  };

  const handleBook = async () => {
    if (isProceeding) return;
    setIsProceeding(true);
    try {
      await handleProceedToForm();
    } finally {
      setIsProceeding(false);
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
      total += hours * (slot.pricePerHour ?? ground.basePrice ?? ground.price);
    });
    return total;
  };

  const headerPricePerHour = displayPricePerHour ?? ground.basePrice ?? ground.price;
  const galleryImages = (ground.images || []).filter((u) => u && String(u).trim());
  const heroImages = galleryImages.length ? galleryImages : ["/placeholder.svg"];
  const totalPrice = calculatePrice();
  const hasLocation =
    typeof ground.latitude === "number" &&
    !Number.isNaN(ground.latitude) &&
    typeof ground.longitude === "number" &&
    !Number.isNaN(ground.longitude);
  const directionsUrl = hasLocation
    ? `https://www.google.com/maps/dir/?api=1&destination=${ground.latitude},${ground.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ground.address || ground.name)}`;
  const showTimes = currentStep !== "date" && !!selectedDate;
  // Phones: the time picker is its own "Choose a time" screen.
  const showTimeScreen = currentStep !== "date";
  const bookingUnavailable = acceptsOnlinePayments === false;
  const canBook = currentStep === "slot" && selectedSlots.length > 0 && !isProceeding && !bookingUnavailable;
  const rating = Number(ground.rating || 0);
  const courtCount = Number(ground.courts || 0);
  const area = ground.address?.split(",").slice(0, 2).join(",").trim() || ground.address || "";
  const hours = selectedSlots.length;

  const shortDate = (() => {
    if (!selectedDate) return "";
    const wd = formatYMDForDisplay(selectedDate, { weekday: "short" });
    const d = formatYMDForDisplay(selectedDate, { day: "numeric" });
    const m = formatYMDForDisplay(selectedDate, { month: "short" });
    return `${wd} ${d} ${m}`;
  })();
  const barTitle = hours ? formatPrice(totalPrice) : "Select hours";
  const barSub = hours ? `${hours} ${hours === 1 ? "hr" : "hrs"} · ${shortDate}` : "Tap one or more slots";

  const startBooking = () => {
    if (bookingUnavailable) return;
    const d = String(selectedDate || "").trim();
    handleDateSelect(d && isValidBookableYMD(d, todayStr) ? d : todayStr);
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href.split("?")[0] : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: ground.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        showSuccess("Link copied");
      }
    } catch {
      // Share sheet dismissed.
    }
  };

  const facts = [
    { value: rating > 0 ? `${rating.toFixed(1)}★` : "New", label: rating > 0 ? "Rating" : "No ratings yet" },
    { value: String(courtCount), label: courtCount === 1 ? "Court" : "Courts" },
    { value: formatPriceShort(headerPricePerHour), label: "PKR / hr" },
    { value: ground.sportType || "—", label: "Sport" },
  ];

  const factsEl = (
    <ul className="grid grid-cols-4 rounded-[18px] bg-card shadow-soft" aria-label="Quick facts">
      {facts.map((f, i) => (
        <li key={f.label} className={cn("min-w-0 px-1 py-3 text-center", i < 3 && "border-r border-border")}>
          <span className={cn("block truncate font-bold text-foreground", f.value.length > 6 ? "text-[13px] leading-[25px] sm:text-[15px]" : "text-[17px]")}>{f.value}</span>
          <span className="block truncate text-xs text-muted-foreground">{f.label}</span>
        </li>
      ))}
    </ul>
  );

  const sectionHead = (title, link) => (
    <div className="mb-2.5 mt-5 flex items-baseline justify-between gap-3">
      <h2 className="text-[21px] font-bold tracking-[-0.015em] text-foreground">{title}</h2>
      {link}
    </div>
  );

  const unavailableNotice = (
    <div role="status" className="flex items-start gap-3 rounded-2xl bg-secondary px-4 py-4">
      <CreditCard className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-foreground">Online booking isn&apos;t available yet</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          The owner is still setting up payments for this ground. Please check back soon.
        </p>
      </div>
    </div>
  );

  const picker = (
    <div className="space-y-3.5">
      <DateStrip
        todayStr={todayStr}
        maxDateStr={maxBookableDateStr}
        selectedDate={selectedDate}
        onSelect={handlePickDate}
        disabled={isProceeding}
      />
      {showTimes ? (
        <TimeSlotSelector
          selectedDate={selectedDate}
          timeSlots={timeSlots}
          courts={courts}
          pricePerHour={headerPricePerHour}
          onSlotSelect={handleSlotSelect}
          selectedSlots={selectedSlots}
          recommendedCount={recommendedSlots.length}
          onRefresh={handleManualRefresh}
          onCancel={handleClearSelection}
          isRefreshing={isRefreshing}
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-secondary px-5 py-7 text-center">
          <CalendarDays className="size-6 text-orange" aria-hidden />
          <p className="text-sm font-semibold text-foreground">Pick a date to see live availability</p>
          <p className="text-xs text-muted-foreground">Book up to 30 days ahead, one hour at a time.</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <Header user={user} onLogout={logout} hideTabBar />

      {/* ---------- Ground details (always on desktop; first screen on phones) ---------- */}
      <div className={cn(showTimeScreen && "hidden lg:block")}>
        <MobileNavBar
          title={ground.name}
          onBack={handleLeaveToGrounds}
          backLabel="Back to grounds"
          actions={
            <CircleButton onClick={handleShare} aria-label="Share this ground">
              <Share className="size-[18px]" aria-hidden />
            </CircleButton>
          }
        />

        <main id="main" className="pb-32 lg:pb-16">
          {/* Phone/tablet hero: full-bleed, swipeable */}
          <div className="relative h-[330px] w-full overflow-hidden bg-secondary sm:h-[420px] lg:hidden">
            <div
              className="no-scrollbar relative flex h-full snap-x snap-mandatory overflow-x-auto"
              onScroll={(e) => {
                const el = e.currentTarget;
                setHeroIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {heroImages.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="relative h-full w-full shrink-0 snap-start"
                  aria-label={`Photo ${i + 1} of ${heroImages.length}. Open gallery`}
                >
                  <img src={src} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/30 to-transparent" />
            {heroImages.length > 1 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3.5 flex justify-center gap-1.5" aria-hidden>
                {heroImages.map((_, i) => (
                  <span key={i} className={cn("size-[7px] rounded-full", i === heroIndex ? "bg-white" : "bg-white/50")} />
                ))}
              </div>
            )}
          </div>

          <div className="app-container lg:pt-9">
            {/* Breadcrumb (tablet + desktop) */}
            <nav aria-label="Breadcrumb" className="hidden pt-4 text-sm text-muted-foreground md:block lg:pt-0">
              <button type="button" onClick={handleLeaveToGrounds} className="font-medium text-foreground underline decoration-orange decoration-2 underline-offset-4">
                Browse grounds
              </button>
              <span aria-hidden> › </span>
              {ground.sportType}
              <span aria-hidden> › </span>
              <span className="text-foreground">{ground.name}</span>
            </nav>

            {/* Desktop gallery mosaic */}
            <div
              className={cn(
                "relative mt-4 hidden overflow-hidden rounded-[22px] lg:grid",
                heroImages.length >= 3 ? "h-[390px] grid-cols-[2fr_1fr] grid-rows-2 gap-2.5" : "h-[400px]"
              )}
            >
              {heroImages.slice(0, heroImages.length >= 3 ? 3 : 1).map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className={cn("group relative overflow-hidden bg-secondary", i === 0 && heroImages.length >= 3 && "row-span-2")}
                  aria-label={`Open photo ${i + 1}`}
                >
                  <img src={src} alt="" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                </button>
              ))}
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="absolute bottom-3 right-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-glass px-3.5 text-sm font-semibold text-foreground shadow-soft backdrop-blur-md"
                >
                  <Images className="size-4" aria-hidden />
                  All {galleryImages.length} photos
                </button>
              )}
            </div>

            <div className="lg:mt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_410px] lg:items-start lg:gap-10">
              {/* Left column */}
              <div className="min-w-0">
                <div className="pt-[18px] lg:pt-0">
                  <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-foreground lg:text-[38px] lg:font-extrabold">
                    {ground.name}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground lg:text-base">
                    {ground.sportType}
                    {area ? ` · ${area}` : ""}
                  </p>
                </div>

                <div className="mt-3.5 lg:mt-5">{factsEl}</div>

                {/* Phones/tablets: the desktop panel shows this instead */}
                {bookingUnavailable && <div className="mt-3.5 lg:hidden">{unavailableNotice}</div>}

                {ground.description && (
                  <p className="mt-4 max-w-[62ch] whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground lg:text-base">
                    {ground.description}
                  </p>
                )}

                <div className="lg:mt-2 lg:grid lg:grid-cols-2 lg:gap-5">
                  <section aria-label="Location">
                    {sectionHead(
                      "Location",
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[15px] font-medium text-foreground underline decoration-orange decoration-2 underline-offset-4"
                      >
                        <Navigation className="size-3.5" aria-hidden />
                        Directions
                      </a>
                    )}
                    {hasLocation ? (
                      <div className="h-[150px] overflow-hidden rounded-[18px] bg-secondary shadow-soft lg:h-[200px]">
                        <GroundLocationMap latitude={ground.latitude} longitude={ground.longitude} name={ground.name} />
                      </div>
                    ) : (
                      <div className="flex h-[120px] items-center justify-center gap-2 rounded-[18px] bg-card text-sm text-muted-foreground shadow-soft">
                        <MapPin className="size-4 text-orange" aria-hidden />
                        Map not available
                      </div>
                    )}
                    <p className="mt-2.5 flex items-start gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {ground.address}
                    </p>
                  </section>

                  <GroundReviews groundId={ground.id} />
                </div>

                <ul className="mt-5 divide-y divide-border rounded-[18px] bg-card shadow-soft">
                  <li className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-[15px]">
                    <span className="text-foreground">Cancellations</span>
                    <span className="text-right text-muted-foreground">Free up to 2 hours before</span>
                  </li>
                  <li className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-[15px]">
                    <span className="text-foreground">Payment</span>
                    <span className="text-right text-muted-foreground">
                      {bookingUnavailable ? "Online payment not set up yet" : "Secure checkout by Stripe"}
                    </span>
                  </li>
                </ul>
              </div>

              {/* Desktop sticky booking panel */}
              <aside aria-label="Book this ground" className="hidden lg:sticky lg:top-[88px] lg:block">
                <div className="rounded-[20px] bg-card pt-5 shadow-soft">
                  <div className="flex items-baseline justify-between gap-3 px-4 pb-3">
                    <p className="text-[22px] font-bold text-foreground">
                      {formatPrice(headerPricePerHour)} <span className="text-sm font-normal text-muted-foreground">/ hour</span>
                    </p>
                    {rating > 0 && (
                      <p className="text-sm text-muted-foreground">
                        <span className="text-orange" aria-hidden>
                          ★
                        </span>{" "}
                        {rating.toFixed(1)}
                      </p>
                    )}
                  </div>
                  {bookingUnavailable ? (
                    <div className="px-4 pb-4">{unavailableNotice}</div>
                  ) : (
                    <>
                      <div className="px-4">{picker}</div>
                      <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-border p-4">
                        <div aria-live="polite" className="min-w-0">
                          <p className="text-xl font-bold text-foreground">{barTitle}</p>
                          <p className="truncate text-[13px] text-muted-foreground">
                            {showTimes ? barSub : "Pick a date first"}
                          </p>
                        </div>
                        <Button size="lg" className="shrink-0 px-6" onClick={handleBook} disabled={!canBook}>
                          {isProceeding ? "Holding…" : "Book"}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </main>

        <div className="hidden lg:block">
          <Footer />
        </div>

        {!showTimeScreen && (
          <MobileBookingBar
            title={formatPrice(headerPricePerHour)}
            subtitle={
              bookingUnavailable
                ? "Online booking not available yet"
                : `per hour · ${courtCount} ${courtCount === 1 ? "court" : "courts"}`
            }
            onAction={startBooking}
            actionLabel="Book"
            disabled={bookingUnavailable}
          />
        )}
      </div>

      {/* ---------- Phones: "Choose a time" screen ---------- */}
      {showTimeScreen && (
        <div className="lg:hidden">
          <MobileNavBar title="Choose a time" onBack={handleCancelToDateStep} backLabel={`Back to ${ground.name}`} />
          <main id="main-times" className="app-container pb-36 pt-[62px] md:pt-6">
            <button
              type="button"
              onClick={handleCancelToDateStep}
              className="mb-3 hidden items-center gap-1 text-sm font-medium text-foreground md:inline-flex"
            >
              <ChevronLeft className="size-4" aria-hidden />
              {ground.name}
            </button>
            <h1 className="text-[30px] font-extrabold leading-[1.1] tracking-[-0.025em] text-foreground">Choose a time</h1>
            <p className="mb-3.5 mt-1 text-[15px] text-muted-foreground">{ground.name}</p>
            {bookingUnavailable ? unavailableNotice : picker}
          </main>
          <MobileBookingBar
            title={barTitle}
            subtitle={barSub}
            onAction={handleBook}
            actionLabel={isProceeding ? "Holding…" : "Book"}
            disabled={!canBook}
          />
        </div>
      )}

      <PaymentSheet
        open={currentStep === "form" && selectedSlots.length > 0}
        onOpenChange={(open) => {
          if (!open) handleBackFromForm();
        }}
      >
        <BookingForm
          groundName={ground.name}
          selectedDate={selectedDate}
          selectedSlots={selectedSlots}
          timeSlots={timeSlots}
          courts={courts}
          totalPrice={totalPrice}
          onSubmitBooking={handleSubmitBooking}
          onCancel={handleBackFromForm}
        />
      </PaymentSheet>

      <GroundGalleryModal ground={ground} isOpen={galleryOpen} onClose={() => setGalleryOpen(false)} />
    </div>
  );
}

/** Frosted sticky bottom bar on phones/tablets: "PKR 5,000 · 2 hrs · Tue 1 Dec  [Book]". */
function MobileBookingBar({ title, subtitle, onAction, actionLabel, disabled = false }) {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-bottombar", "");
    return () => root.removeAttribute("data-bottombar");
  }, []);

  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-glass backdrop-blur-xl backdrop-saturate-[1.8] lg:hidden">
      <div className="app-container flex items-center justify-between gap-3 pb-4 pt-3">
        <div className="min-w-0" aria-live="polite">
          <p className="truncate text-xl font-bold text-foreground">{title}</p>
          <p className="truncate text-[13px] text-muted-foreground">{subtitle}</p>
        </div>
        <Button size="lg" className="shrink-0 px-7" onClick={onAction} disabled={disabled}>
          {actionLabel}
        </Button>
      </div>
    </div>
  );
}

function BookingPageSkeleton({ user, logout }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header user={user} onLogout={logout} hideTabBar />
      <main id="main" className="flex-1 pb-16" aria-busy="true">
        <Skeleton className="h-[330px] w-full rounded-none lg:hidden" />
        <div className="app-container lg:pt-9">
          <Skeleton className="mt-4 hidden h-[390px] w-full rounded-[22px] lg:block" />
          <div className="mt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_410px] lg:gap-10">
            <div>
              <Skeleton className="h-8 w-2/3 max-w-md" />
              <Skeleton className="mt-2 h-4 w-1/2 max-w-sm" />
              <Skeleton className="mt-5 h-[68px] w-full rounded-[18px]" />
            </div>
            <Skeleton className="hidden h-[28rem] rounded-[20px] lg:block" />
          </div>
        </div>
        <span className="sr-only">Loading ground…</span>
      </main>
    </div>
  );
}
