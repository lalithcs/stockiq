// Rate limit tracker for Yahoo Finance API
interface RateLimitInfo {
  requestCount: number;
  resetTime: number;
  lastRequestTime: number;
  isBlocked: boolean;
}

const RATE_LIMIT = {
  MAX_REQUESTS_PER_HOUR: 2000,
  COOLDOWN_PERIOD: 3600000, // 1 hour in milliseconds
  MIN_REQUEST_INTERVAL: 1000, // 1 second between requests
};

class RateLimitTracker {
  private info: RateLimitInfo = {
    requestCount: 0,
    resetTime: Date.now() + RATE_LIMIT.COOLDOWN_PERIOD,
    lastRequestTime: 0,
    isBlocked: false,
  };

  private requestLog: Array<{ timestamp: number; stockCount: number; success: boolean }> = [];

  // Check if we can make a request
  canMakeRequest(): { allowed: boolean; reason?: string; waitTime?: number } {
    const now = Date.now();

    // Reset counter if cooldown period has passed
    if (now >= this.info.resetTime) {
      this.reset();
    }

    // Check if blocked
    if (this.info.isBlocked) {
      const waitTime = this.info.resetTime - now;
      return {
        allowed: false,
        reason: 'Rate limit exceeded',
        waitTime: Math.ceil(waitTime / 1000),
      };
    }

    // Check if too many requests
    if (this.info.requestCount >= RATE_LIMIT.MAX_REQUESTS_PER_HOUR) {
      this.info.isBlocked = true;
      const waitTime = this.info.resetTime - now;
      return {
        allowed: false,
        reason: 'Hourly limit reached',
        waitTime: Math.ceil(waitTime / 1000),
      };
    }

    // Check minimum interval between requests
    const timeSinceLastRequest = now - this.info.lastRequestTime;
    if (timeSinceLastRequest < RATE_LIMIT.MIN_REQUEST_INTERVAL) {
      return {
        allowed: false,
        reason: 'Too frequent requests',
        waitTime: Math.ceil((RATE_LIMIT.MIN_REQUEST_INTERVAL - timeSinceLastRequest) / 1000),
      };
    }

    return { allowed: true };
  }

  // Record a successful request
  recordRequest(stockCount: number) {
    const now = Date.now();
    this.info.requestCount++;
    this.info.lastRequestTime = now;

    // Log the request
    this.requestLog.push({
      timestamp: now,
      stockCount,
      success: true,
    });

    // Keep only last 100 requests in log
    if (this.requestLog.length > 100) {
      this.requestLog.shift();
    }

    console.log(`📊 API Request #${this.info.requestCount}/${RATE_LIMIT.MAX_REQUESTS_PER_HOUR} | Stocks: ${stockCount} | Remaining: ${this.getRemainingRequests()}`);
  }

  // Record a failed request
  recordFailure(reason: string) {
    const now = Date.now();
    this.requestLog.push({
      timestamp: now,
      stockCount: 0,
      success: false,
    });

    console.error(`❌ API Request failed: ${reason}`);
  }

  // Get remaining requests
  getRemainingRequests(): number {
    return Math.max(0, RATE_LIMIT.MAX_REQUESTS_PER_HOUR - this.info.requestCount);
  }

  // Get time until reset
  getTimeUntilReset(): number {
    return Math.max(0, this.info.resetTime - Date.now());
  }

  // Get current status
  getStatus(): {
    requestCount: number;
    remaining: number;
    resetIn: number;
    isBlocked: boolean;
    recentRequests: number;
  } {
    const now = Date.now();
    const last5Minutes = this.requestLog.filter(
      (log) => now - log.timestamp < 300000
    ).length;

    return {
      requestCount: this.info.requestCount,
      remaining: this.getRemainingRequests(),
      resetIn: Math.ceil(this.getTimeUntilReset() / 1000),
      isBlocked: this.info.isBlocked,
      recentRequests: last5Minutes,
    };
  }

  // Reset the tracker
  reset() {
    this.info = {
      requestCount: 0,
      resetTime: Date.now() + RATE_LIMIT.COOLDOWN_PERIOD,
      lastRequestTime: 0,
      isBlocked: false,
    };
    console.log('✅ Rate limit reset');
  }

  // Get statistics
  getStats() {
    const totalRequests = this.requestLog.length;
    const successfulRequests = this.requestLog.filter((log) => log.success).length;
    const failedRequests = totalRequests - successfulRequests;
    const totalStocks = this.requestLog.reduce((sum, log) => sum + log.stockCount, 0);

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      totalStocksFetched: totalStocks,
      averageStocksPerRequest: totalRequests > 0 ? (totalStocks / totalRequests).toFixed(1) : 0,
      successRate: totalRequests > 0 ? ((successfulRequests / totalRequests) * 100).toFixed(1) : 0,
    };
  }
}

// Singleton instance
export const rateLimitTracker = new RateLimitTracker();

// Helper to check and wait if needed
export async function checkRateLimit(): Promise<void> {
  const check = rateLimitTracker.canMakeRequest();
  
  if (!check.allowed) {
    throw new Error(
      `${check.reason}. Please wait ${check.waitTime} seconds before trying again.`
    );
  }
}

// Helper to log API stats
export function logApiStats() {
  const status = rateLimitTracker.getStatus();
  const stats = rateLimitTracker.getStats();

  console.log('\n📈 API Usage Statistics:');
  console.log(`  Requests: ${status.requestCount}/${RATE_LIMIT.MAX_REQUESTS_PER_HOUR} (${status.remaining} remaining)`);
  console.log(`  Reset in: ${Math.floor(status.resetIn / 60)}m ${status.resetIn % 60}s`);
  console.log(`  Recent (5min): ${status.recentRequests} requests`);
  console.log(`  Total stocks fetched: ${stats.totalStocksFetched}`);
  console.log(`  Success rate: ${stats.successRate}%`);
  console.log(`  Status: ${status.isBlocked ? '🔴 BLOCKED' : '🟢 ACTIVE'}\n`);
}
