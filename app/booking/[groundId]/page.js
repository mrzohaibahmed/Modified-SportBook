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
import {
  CalendarDays,
  ChevronLeft,
  Images,
  LayoutGrid,
  MapPin,
  Navigation,
  SearchX,
  Star,
  Tag,
  Trophy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getLocalDateString,
  getFirstBookableHourForDate,
  parseSlotStartHour,
  isValidCalendarYMD,
  isValidBookableYMD,
  getMaxBookableDateString,
} from "@/lib/booking-datetime";
import { formatPKR } from "@/lib/currency";
import { showError, showWarning } from "@/lib/toast";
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
  const [galleryOpen, setGalleryOpen] = useState(false);
  const todayStr = getLocalDateString();
  const shownRecommendationSignatureRef = useRef("");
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

  // Generate time slots and fetch blocked slots when date is selected
  const generateTimeSlotsAndFetchBlocks = async (force = false, dateOverride) => {
    const bookingDate = dateOverride ?? selectedDate;
    if (!bookingDate || !groundId) return;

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
      const blockedRes = await fetch(`/api/timeblocks?groundId=${groundId}&date=${bookingDate}`, {
        cache: force ? 'no-cache' : 'default',
      });
      const blockedSlotsPayload = blockedRes.ok ? await blockedRes.json() : [];
      setBlockedSlots(blockedSlotsPayload);

      // Fetch already-booked slots for this ground and date (slot times only)
      const bookingsRes = await fetch(
        `/api/bookings/occupied?groundId=${encodeURIComponent(groundId)}&date=${encodeURIComponent(bookingDate)}`,
        { cache: force ? 'no-cache' : 'default' }
      );
      const bookings = bookingsRes.ok ? await bookingsRes.json() : [];
      const todayBookings = bookings.filter(
        (b) => b.date === bookingDate && b.status !== "cancelled"
      );
      setDateBookings(todayBookings);

      // Fetch active temporary reservation holds (real-time slot locking).
      // Sent with the caller's token so the server can tell us which holds
      // are ours without revealing other players' ids.
      const reservationsRes = await apiFetch(
        `/api/reservations/active?groundId=${groundId}&date=${bookingDate}`,
        {
          cache: force ? "no-cache" : "default",
        }
      );
      const reservationsPayload = reservationsRes.ok
        ? await reservationsRes.json().catch(() => ({}))
        : {};
      const reservations = Array.isArray(reservationsPayload?.reservations)
        ? reservationsPayload.reservations
        : [];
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

      let recommendedRows = [];
      try {
        const recommendationsRes = await apiFetch(
          `/api/recommendations/slots?groundId=${encodeURIComponent(groundId          )}&date=${encodeURIComponent(
            bookingDate
          )}&playerId=${encodeURIComponent(user?.uid || "")}`,
          {
            cache: force ? "no-cache" : "default",
          }
        );
        const recommendationsPayload = recommendationsRes.ok
          ? await recommendationsRes.json().catch(() => ({}))
          : {};
        recommendedRows = Array.isArray(recommendationsPayload?.slots)
          ? recommendationsPayload.slots.filter((slot) => slot?.isRecommended)
          : [];
      } catch {
        recommendedRows = [];
      }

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

      const enrichedTimeSlots = updatedTimeSlots.map((slot) => {
        const recommendation = recommendationMap.get(`${slot.startTime}|${slot.endTime}`) || null;
        return {
          ...slot,
          slotRecommendation: recommendation,
          isRecommendedSlot: !!recommendation,
        };
      });

      let slotPrices = {};
      try {
        const pricingRes = await fetch(
          `/api/pricing/ground?groundId=${encodeURIComponent(groundId)}&date=${encodeURIComponent(bookingDate)}`,
          { cache: force ? "no-cache" : "default" }
        );
        if (pricingRes.ok) {
          const pricing = await pricingRes.json();
          if (pricing.slotPrices && typeof pricing.slotPrices === "object") {
            slotPrices = pricing.slotPrices;
          }
          setDisplayPricePerHour(resolveDisplayPricePerHour(pricing, bookingDate, ground, todayStr));
        }
      } catch {
        // Fall back to base price per slot below.
      }

      const pricedTimeSlots = enrichedTimeSlots.map((slot) => ({
        ...slot,
        pricePerHour: slotPrices[slot.startTime] ?? ground?.basePrice ?? ground?.price,
      }));

      const compactRecommended = recommendedRows.map((slot) => ({
        startTime: slot.startTime,
        score: slot.score,
      }));
      setRecommendedSlots(compactRecommended);
      setTimeSlots(pricedTimeSlots);
      setLastUpdateTime(new Date());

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
        <main id="main" className="container flex flex-1 items-center justify-center py-16">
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
  const stepIndex = currentStep === "date" ? 0 : currentStep === "slot" ? 1 : 2;
  const showTimes = currentStep !== "date" && !!selectedDate;
  const canBook = currentStep === "slot" && selectedSlots.length > 0 && !isProceeding;
  const rating = Number(ground.rating || 0);

  const facts = [
    { icon: Tag, label: "Price", value: `${formatPKR(headerPricePerHour)}`, sub: "per hour" },
    { icon: LayoutGrid, label: "Courts", value: String(ground.courts || 0), sub: Number(ground.courts) === 1 ? "court" : "courts" },
    { icon: Star, label: "Rating", value: rating > 0 ? rating.toFixed(1) : "New", sub: rating > 0 ? "out of 5" : "no ratings yet" },
    { icon: Trophy, label: "Sport", value: ground.sportType || "—", sub: "indoor" },
  ];

  const bookingPanel = (
    <div className="rounded-3xl bg-card p-5 shadow-lift ring-1 ring-border/60 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p>
          <span className="text-2xl font-bold tracking-tight text-foreground">{formatPKR(headerPricePerHour)}</span>
          <span className="text-sm text-muted-foreground"> / hour</span>
        </p>
        {ground.dynamic && selectedDate === todayStr && (
          <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-foreground">
            Today&apos;s price
          </span>
        )}
      </div>

      <ol className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold" aria-label="Booking progress">
        {["Date", "Time", "Pay"].map((label, i) => (
          <li key={label} className="flex items-center gap-2" aria-current={i === stepIndex ? "step" : undefined}>
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full transition-colors",
                i <= stepIndex ? "bg-orange text-navy" : "bg-secondary text-muted-foreground"
              )}
            >
              {i + 1}
            </span>
            <span className={i <= stepIndex ? "text-foreground" : "text-muted-foreground"}>{label}</span>
            {i < 2 && <span className="h-px w-5 bg-border" aria-hidden />}
          </li>
        ))}
      </ol>

      <div className="mt-6">
        <h2 className="mb-3 text-base font-semibold text-foreground">{showTimes ? "Date" : "Pick a date"}</h2>
        <DateStrip
          todayStr={todayStr}
          maxDateStr={maxBookableDateStr}
          selectedDate={selectedDate}
          onSelect={handlePickDate}
          disabled={isProceeding}
        />
      </div>

      <div className="mt-6">
        {showTimes ? (
          <>
            <h2 className="mb-3 text-base font-semibold text-foreground">Pick your times</h2>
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
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-secondary px-5 py-8 text-center">
            <CalendarDays className="size-6 text-orange" aria-hidden />
            <p className="text-sm font-medium text-foreground">Choose a date to see live availability</p>
            <p className="text-xs text-muted-foreground">You can book up to 30 days ahead, one hour at a time.</p>
          </div>
        )}
      </div>

      <div className="mt-6 hidden items-center justify-between gap-4 border-t border-border pt-5 md:flex">
        <div aria-live="polite">
          <p className="text-xs text-muted-foreground">
            {selectedSlots.length
              ? `${selectedSlots.length} ${selectedSlots.length === 1 ? "slot" : "slots"} selected`
              : "No slots selected"}
          </p>
          <p className="text-xl font-bold tracking-tight text-foreground">{formatPKR(totalPrice)}</p>
        </div>
        <Button size="lg" className="min-w-36" onClick={handleBook} disabled={!canBook}>
          {isProceeding ? "Holding slots…" : "Book"}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header user={user} onLogout={logout} hideTabBar />
      <main id="main" className="flex-1 bg-background pb-16 pt-4 sm:pt-6">
        <div className="container">
          <button
            type="button"
            onClick={handleLeaveToGrounds}
            className="-ml-2 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="size-5" aria-hidden />
            Discover
          </button>

          {/* Hero */}
          <div className="relative mt-3">
            <div
              className={cn(
                "grid gap-2 overflow-hidden rounded-3xl",
                heroImages.length >= 3 ? "md:h-[440px] md:grid-cols-3 md:grid-rows-2" : ""
              )}
            >
              {heroImages.slice(0, heroImages.length >= 3 ? 3 : 1).map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className={cn(
                    "group relative block overflow-hidden bg-secondary",
                    i === 0
                      ? "aspect-[4/3] sm:aspect-[16/9] md:col-span-2 md:row-span-2 md:aspect-auto"
                      : "hidden md:block",
                    heroImages.length < 3 && "md:aspect-[21/9]"
                  )}
                  aria-label={i === 0 ? `View photos of ${ground.name}` : `View photo ${i + 1}`}
                >
                  <img
                    src={src}
                    alt=""
                    className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </button>
              ))}
            </div>
            {galleryImages.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setGalleryOpen(true)}
                className="absolute bottom-3 right-3 bg-glass backdrop-blur-md"
              >
                <Images className="size-4" aria-hidden />
                {galleryImages.length > 1 ? `All ${galleryImages.length} photos` : "View photo"}
              </Button>
            )}
          </div>

          {/* Title */}
          <div className="mt-6 sm:mt-8">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">{ground.name}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground sm:text-base">
              {rating > 0 && (
                <span className="flex items-center gap-1 font-semibold text-foreground">
                  <Star className="size-4 fill-orange text-orange" aria-hidden />
                  {rating.toFixed(1)}
                </span>
              )}
              <span>{ground.sportType}</span>
              <span className="flex min-w-0 items-center gap-1">
                <MapPin className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{ground.address}</span>
              </span>
            </p>
          </div>

          {/* Body: facts → booking panel → details on phones; panel sticks on the right on desktop */}
          <div className="mt-8 flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-10">
            <section aria-label="Quick facts" className="lg:col-start-1 lg:row-start-1">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {facts.map(({ icon: Icon, label, value, sub }) => (
                  <li key={label} className="min-w-0 rounded-2xl bg-secondary p-4">
                    <Icon className="size-5 text-orange" aria-hidden />
                    <p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p>
                    <p className="truncate text-base font-semibold text-foreground">{value}</p>
                    <p className="text-xs text-muted-foreground">{sub}</p>
                  </li>
                ))}
              </ul>
            </section>

            <aside aria-label="Book this ground" className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="lg:sticky lg:top-24">{bookingPanel}</div>
            </aside>

            <div className="min-w-0 space-y-12 lg:col-start-1 lg:row-start-2">
              {ground.description && (
                <section aria-labelledby="about-heading">
                  <h2 id="about-heading" className="text-2xl font-bold tracking-tight text-foreground">
                    About this ground
                  </h2>
                  <p className="mt-3 max-w-prose whitespace-pre-line text-base leading-relaxed text-muted-foreground">
                    {ground.description}
                  </p>
                </section>
              )}

              <section aria-labelledby="location-heading">
                <h2 id="location-heading" className="text-2xl font-bold tracking-tight text-foreground">
                  Location
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">{ground.address}</p>
                {hasLocation && (
                  <div className="mt-4 h-64 overflow-hidden rounded-2xl bg-secondary sm:h-80">
                    <GroundLocationMap latitude={ground.latitude} longitude={ground.longitude} name={ground.name} />
                  </div>
                )}
                <Button asChild variant="secondary" className="mt-4">
                  <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
                    <Navigation className="size-4" aria-hidden />
                    Get directions
                  </a>
                </Button>
              </section>

              <GroundReviews groundId={ground.id} />
            </div>
          </div>
        </div>
      </main>
      <Footer />

      <MobileBookingBar
        count={selectedSlots.length}
        total={totalPrice}
        onBook={handleBook}
        disabled={!canBook}
        busy={isProceeding}
        hint={showTimes ? null : "Pick a date to start"}
      />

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

/** Sticky bottom bar on phones: live total + Book. */
function MobileBookingBar({ count, total, onBook, disabled, busy, hint }) {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-bottombar", "");
    return () => root.removeAttribute("data-bottombar");
  }, []);

  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-glass backdrop-blur-xl backdrop-saturate-150 md:hidden">
      <div className="container flex h-20 items-center justify-between gap-4">
        <div className="min-w-0" aria-live="polite">
          <p className="truncate text-xs text-muted-foreground">
            {hint || (count ? `${count} ${count === 1 ? "slot" : "slots"} selected` : "No slots selected")}
          </p>
          <p className="text-xl font-bold tracking-tight text-foreground">{formatPKR(total)}</p>
        </div>
        <Button size="lg" className="min-w-32" onClick={onBook} disabled={disabled}>
          {busy ? "Holding…" : "Book"}
        </Button>
      </div>
    </div>
  );
}

function BookingPageSkeleton({ user, logout }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onLogout={logout} hideTabBar />
      <main id="main" className="flex-1 pb-16 pt-6" aria-busy="true">
        <div className="container">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="mt-4 aspect-[4/3] w-full rounded-3xl sm:aspect-[21/9]" />
          <Skeleton className="mt-8 h-10 w-2/3 max-w-md" />
          <Skeleton className="mt-3 h-5 w-1/2 max-w-sm" />
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="grid h-fit grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-28 rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-[28rem] rounded-3xl" />
          </div>
        </div>
        <span className="sr-only">Loading ground…</span>
      </main>
    </div>
  );
}
