# Auto-Refresh Feature Explanation

## What It Does

The auto-refresh feature automatically checks for availability updates every **5 seconds** while you're selecting time slots.

## Where You See It

1. **Location**: Only on the "Select Time Slots & Courts" step of the booking page
2. **Visual Indicator**: 
   - Shows "🔄 Auto-updates every 5 seconds" text
   - Changes to "🔄 Updating..." while refreshing
   - Has a "🔄 Refresh Now" button for manual refresh

## Why It Exists

**Problem it solves**: Multiple users trying to book the same slots simultaneously

**Scenario**:
1. User A is looking at 10:00 AM slot - it's GREEN (available)
2. User B books that slot at 10:00:03 AM
3. User A's page shows it as GRAY (booked) at 10:00:05 AM (within 2 seconds)
4. User A can't book an already-booked slot ✅

## How It Works

```javascript
// Every 5 seconds when on slot selection step
useEffect(() => {
  if (currentStep === "slot" && selectedDate && groundId) {
    const interval = setInterval(() => {
      console.log("🔄 Auto-refreshing availability...");
      generateTimeSlotsAndFetchBlocks(true); // Fetch latest from server
    }, 5000); // 5000ms = 5 seconds

    return () => clearInterval(interval); // Cleanup when not on slot step
  }
}, [currentStep, selectedDate, groundId]);
```

## When It's Active

✅ **Active**: When you're on the slot selection page (`currentStep === "slot"`)  
❌ **Inactive**: When you're on date selection, form, or confirmation pages

## What Happens During Refresh

1. Fetches latest bookings from database
2. Fetches latest time blocks from database
3. Updates slot colors (green → gray for booked slots)
4. Auto-deselects any slots you selected that became unavailable
5. Shows console log: "🔄 Auto-refreshing availability..."

## Customization Options

### Change Refresh Interval

To change from 5 seconds to a different interval, edit this file:

**File**: `app/booking/[groundId]/page.js`  
**Line**: ~201

```javascript
}, 5000); // Change 5000 to your desired milliseconds
// Examples:
// 10000 = 10 seconds
// 3000 = 3 seconds  
// 15000 = 15 seconds
```

### Disable Auto-Refresh

To disable the auto-refresh feature entirely, comment out or remove the useEffect:

```javascript
// Comment out this entire useEffect block (lines ~195-205)
/* 
useEffect(() => {
  if (currentStep === "slot" && selectedDate && groundId) {
    const interval = setInterval(() => {
      console.log("🔄 Auto-refreshing availability...");
      generateTimeSlotsAndFetchBlocks(true);
    }, 5000);

    return () => clearInterval(interval);
  }
}, [currentStep, selectedDate, groundId]);
*/
```

## Manual Refresh

Users can always manually refresh at any time using the **"🔄 Refresh Now"** button in the UI.

## Performance

- **Lightweight**: Only fetches data when on the slot selection page
- **Efficient**: Uses proper cleanup to prevent memory leaks
- **Optimized**: Only runs when necessary (not during form steps)

## Alternative: WebSocket Implementation

For truly "real-time" updates (instant instead of every 5 seconds), you could implement WebSockets. This would give instant updates but requires:
- WebSocket server setup
- More complex state management
- Higher server load

The 5-second polling approach is simpler, works everywhere, and is sufficient for this use case.

## Summary

**Auto-refresh** = Your booking page automatically checks for slot availability changes every 5 seconds to prevent double-bookings and show the latest status.

