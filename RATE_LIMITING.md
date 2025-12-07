# API Rate Limiting Implementation

## Overview
Comprehensive rate limiting system to protect against Yahoo Finance API limits (2000 requests/hour).

## Components Created

### 1. Rate Limit Tracker (`services/rateLimitTracker.ts`)
Core tracking system with:
- **Request Tracking**: Counts API calls, resets hourly
- **Cooldown Management**: Enforces 1-second minimum between requests
- **Statistics**: Success rate, total stocks fetched, recent requests
- **Auto-Reset**: Clears counters after 1 hour

**Key Features:**
```typescript
- canMakeRequest(): Check if request allowed
- recordRequest(stockCount): Log successful request
- recordFailure(error): Log failed request
- getStatus(): Current usage (X/2000, remaining, reset time)
- getStats(): Success rate, total stocks, etc.
```

**Console Logging:**
```
📊 API Request #45/2000 | Stocks: 5 | Remaining: 1955
📈 API Usage Statistics:
  Requests: 45/2000 (1955 remaining)
  Reset in: 52m 17s
  Recent (5min): 12 requests
  Total stocks fetched: 178
  Success rate: 97.8%
  Status: 🟢 ACTIVE
```

### 2. Yahoo Finance Integration
Updated `services/yahooFinance.ts` with rate limiting:

**Before API Request:**
```typescript
await checkRateLimit(); // Throws error if blocked
```

**After Success:**
```typescript
rateLimitTracker.recordRequest(stockCount);
```

**After Failure:**
```typescript
rateLimitTracker.recordFailure(error.message);
```

**Fallback Strategy:**
- If rate limited → Use cached data (even if expired)
- If no cache → Propagate error to user

### 3. UI Rate Limit Banner (`components/RateLimitBanner.tsx`)
Visual indicator at top of app showing:
- **Green (🟢)**: Normal operation (< 80% used)
- **Orange (⚠️)**: Warning (80-100% used)
- **Red (🔴)**: Blocked (rate limit hit)

**Display:**
```
🟢 API: 45/2000
⚠️ API: 1800/2000 (200 left)
🔴 API: 2000/2000 - Rate limit hit. Resets in 15m
```

**Updates every 5 seconds**, hidden if < 10 requests made.

### 4. Refresh Throttling
Added 3-second cooldown to prevent refresh spam:

**Screens Updated:**
- `app/(tabs)/index.tsx` (Home/Portfolio)
- `app/(tabs)/watchlist.tsx` (Watchlist)
- `app/(tabs)/market.tsx` (Market Overview)

**User Experience:**
- User taps refresh → 3-second cooldown starts
- If taps again → Alert: "You can refresh again in 2 seconds"
- Prevents accidental double-taps
- Catches rate limit errors and shows friendly alert

## How It Works

### Request Flow
```
User Action → Check Cooldown (3s) → Check Rate Limit (2000/hr) → API Call → Record Success/Failure
     ↓              ↓                        ↓                          ↓              ↓
   Refresh     Show Alert           Show Error Alert              Update UI      Log Stats
```

### Rate Limit Logic
1. **First Hour**: Requests allowed until 2000 reached
2. **After 2000**: New requests blocked, cache used instead
3. **After 1 Hour**: Counter resets, requests allowed again
4. **Minimum Interval**: 1 second between any two requests

### Caching Strategy
- **Cache Hit**: Use cached data (no API call)
- **Cache Miss**: Make API call → Record request
- **Rate Limited**: Use expired cache if available
- **No Cache + Limited**: Show error to user

## Statistics Tracked

### Per Request:
- Timestamp
- Stock count fetched
- Success/failure status
- Error message (if failed)

### Overall:
- Total requests in current hour
- Remaining requests (2000 - used)
- Time until reset
- Recent requests (last 5 minutes)
- Total stocks fetched
- Success rate percentage
- Average stocks per request

## Testing

### Console Output Examples:
```bash
# Successful request
🌐 Fetching fresh data for RELIANCE.NS
📊 API Request #23/2000 | Stocks: 1 | Remaining: 1977

# Batch request
📊 Fetching 20 stocks...
✅ Fetched 5/20 stocks
✅ Fetched 10/20 stocks
✅ Fetched 15/20 stocks
✅ Fetched 20/20 stocks
📈 API Usage Statistics:
  Requests: 43/2000 (1957 remaining)
  Reset in: 48m 32s
  Recent (5min): 20 requests
  Total stocks fetched: 212
  Success rate: 98.2%
  Status: 🟢 ACTIVE

# Rate limit hit
🚫 Rate limit check failed for TCS.NS: Rate limit exceeded...
⚠️ Using expired cache due to rate limit for TCS.NS
```

## Benefits

### For Users:
- **Visibility**: See API usage in real-time
- **Protection**: Automatic blocking prevents failures
- **Fallback**: Expired cache used when limited
- **Feedback**: Clear alerts when refreshing too fast

### For Developers:
- **Statistics**: Track API usage patterns
- **Debugging**: Detailed console logs
- **Monitoring**: Success rate tracking
- **Prevention**: Proactive rate limit management

## Configuration

### Adjustable Parameters:
```typescript
// rateLimitTracker.ts
MAX_REQUESTS_PER_HOUR: 2000
MIN_REQUEST_INTERVAL: 1000 (1 second)
RATE_LIMIT_WINDOW: 3600000 (1 hour)

// Screen refresh cooldowns
REFRESH_COOLDOWN: 3000 (3 seconds)

// Banner update interval
Banner Update: 5000ms (5 seconds)
```

## Future Enhancements

### Planned:
1. **Smart Caching**: Different cache durations based on market hours
   - Market open (9:15 AM - 3:30 PM IST): 2-minute cache
   - After market close: 1-hour cache
   - Weekends/holidays: 24-hour cache

2. **Batch Optimization**: Dynamically adjust batch size based on remaining quota
   - High quota: Larger batches
   - Low quota: Smaller batches, more caching

3. **Priority Requests**: Portfolio stocks get priority over watchlist
   - Critical data refreshed first
   - Less important data uses cache when quota low

4. **Historical Analysis**: Track usage patterns over days
   - Peak usage times
   - Most-fetched stocks
   - Optimize fetch strategy

## API Endpoints Tracked

All Yahoo Finance endpoints are tracked:
1. **Stock Price Data**: `fetchStockData(symbol)`
2. **Multiple Stocks**: `fetchMultipleStocks(symbols[])`
3. **Historical Charts**: `fetchHistoricalData(symbol, range)`

Each endpoint calls:
- `checkRateLimit()` before request
- `recordRequest()` after success
- `recordFailure()` after error

## Error Handling

### Rate Limit Exceeded:
```typescript
throw new Error(
  "Rate limit exceeded. Please wait X seconds before trying again."
);
```

### User Sees:
- Alert dialog with wait time
- Banner shows red status
- Expired cache data used if available
- Refresh button cooldown enforced

## Summary

Complete rate limiting system provides:
✅ Request tracking (2000/hour limit)
✅ Console logging with statistics
✅ UI banner showing real-time status
✅ 3-second refresh cooldown
✅ Expired cache fallback
✅ Detailed error messages
✅ Success rate monitoring

**No more silent API failures!** Users see exactly what's happening and why.
