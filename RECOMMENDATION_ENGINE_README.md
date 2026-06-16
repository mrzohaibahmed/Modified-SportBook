# AI Slot Recommendation Engine (FR-08)

This document explains the current SportsBook slot recommendation engine, its data flow, and files involved.

## What it does

The engine recommends booking slots for a player based on:

- Past booking behavior (`FR08-01`)
- Current slot availability (`FR08-02`)
- Peak hour demand (`FR08-02`)
- City weather conditions by hour (`FR08-02`)
- Ongoing learning from interaction logs (`FR08-04`)

The UI shows a **Recommended** badge in the slot time section (left column) when that slot time is recommended.

## High-level flow

1. User opens the booking slot page.
2. Frontend loads slot availability and calls `GET /api/recommendations/slots`.
3. Backend scores every slot time for the selected date.
4. Top `N` available slot times are marked `isRecommended: true` (default `N=2`).
5. Frontend maps recommendations to slot rows and renders a **Recommended** badge in the time column.
6. Frontend logs recommendation interactions (`shown`, `selected`, `booked`) to feedback API.
7. Cron route updates scoring weights from recent interaction outcomes.

## Scoring logic

Implemented in `lib/recommendation/slot-recommender.js`.

### Inputs

- Ground metadata (mainly number of courts)
- Bookings for selected date
- Active owner blocks for selected date
- Active reservations (other users' holds)
- Player booking history
- Peak-hour popularity (last ~30 days)
- City weather forecast (OpenWeather)
- Current model weights

### Availability-first behavior

Unavailable slot times are filtered by:

- Existing bookings/blocks/reservations across courts for that hour
- Past time for current day

### Factor scores

- `history`: preference from player’s previously booked start times
- `peak`: global popularity by start time
- `weather`: weather suitability from hourly city forecast
- `availability`: boosts slot times with higher court availability ratio (`availableCourts / totalCourts`)

### Final score

Weighted sum, normalized to `0..100`.

Default weights:

- `history: 0.45`
- `peak: 0.25`
- `weather: 0.20`
- `availability: 0.10`

Top 2 available slot times are recommended by default.

## Weather source (current implementation)

The recommender uses OpenWeather forecast API with existing env key:

- `WEATHER_API_KEY` (required for weather fetch)
- `WEATHER_CITY` (optional, defaults to `Lahore,PK`)

Behavior:

- Calls `https://api.openweathermap.org/data/2.5/forecast` with `q=<WEATHER_CITY>`.
- Parses forecast points and keeps entries for `selectedDate`.
- Converts forecast timestamps to city-local hour using API timezone offset.
- Because OpenWeather forecast is 3-hour buckets, each slot hour uses nearest available forecast hour.
- If weather fetch fails or key is missing, weather factor falls back safely and scoring continues.

## APIs involved

### 1) Recommendation retrieval

- **Route:** `GET /api/recommendations/slots`
- **File:** `app/api/recommendations/slots/route.js`
- **Query params:** `groundId`, `date`, `playerId`
- **Returns:** `slots[]` with `score`, `factors`, `isRecommended`, plus summary metadata.

### 2) Interaction logging (feedback loop)

- **Route:** `POST /api/recommendations/interactions`
- **File:** `app/api/recommendations/interactions/route.js`
- **Actions logged:** `shown`, `selected`, `booked`, `ignored`, `feedback`
- **Purpose:** data source for continuous improvement.

### 3) Weekly weight update

- **Route:** `GET /api/cron/recommendation-weights`
- **File:** `app/api/cron/recommendation-weights/route.js`
- **Purpose:** rebalances global weights from recent interactions.
- **Security:** supports `x-cron-secret` check via `CRON_SECRET`.

## Models involved

### Recommendation-specific

- `models/RecommendationWeight.js`
  - Stores versioned scoring weights.
- `models/RecommendationInteraction.js`
  - Stores recommendation impressions and user actions.

### Existing models used by scoring

- `models/Booking.js` (past behavior + occupancy)
- `models/Reservation.js` (temporary holds)
- `models/TimeBlock.js` (owner-blocked slots)
- `models/Ground.js` (court count and ground metadata)

## Frontend integration

### Booking page orchestration

- **File:** `app/booking/[groundId]/page.js`
- Fetches recommendations after slot availability is loaded.
- Merges recommendation metadata into slot rows.
- Logs:
  - `shown` when recommendations are displayed
  - `selected` when a recommended slot is selected
  - `booked` when user proceeds with recommended selection

### Slot UI badge rendering

- **File:** `components/booking/time-slot-selector.js`
- Badge location: **slot/time section** (left column), not per-court cell.
- Shows **Recommended** when the slot time row is recommended.

## Files involved (complete list)

- `lib/recommendation/slot-recommender.js`
- `app/api/recommendations/slots/route.js`
- `app/api/recommendations/interactions/route.js`
- `app/api/cron/recommendation-weights/route.js`
- `models/RecommendationWeight.js`
- `models/RecommendationInteraction.js`
- `models/Ground.js`
- `app/booking/[groundId]/page.js`
- `components/booking/time-slot-selector.js`
- `models/Booking.js`
- `models/Reservation.js`
- `models/TimeBlock.js`

## Operational notes

- Weather failures do not break recommendations; fallback weather score is used.
- Interaction logging failures are non-blocking for booking UX.
- Cron route should be scheduled regularly (e.g., weekly) for continuous improvement.
- If no interaction signal exists in retrain window, existing weights are kept.

