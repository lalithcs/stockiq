import axios from 'axios';
import { cachePrice, getCachedPrice } from './database';
import { StockData, PriceCache } from '../types';
import { rateLimitTracker, checkRateLimit, logApiStats } from './rateLimitTracker';

// Fetch single stock data from Yahoo Finance
export const fetchStockData = async (symbol: string): Promise<StockData | null> => {
  try {
    // Check cache first
    const cached = getCachedPrice(symbol) as any;
    if (cached) {
      console.log(`📦 Using cached price for ${symbol}`);
      return {
        symbol: cached.symbol,
        price: cached.price,
        change: cached.change,
        changePercent: cached.change_percent,
        volume: cached.volume,
      };
    }

    console.log(`🌐 Fetching fresh data for ${symbol}`);
    
    // Check rate limit before making API request
    try {
      await checkRateLimit();
    } catch (error: any) {
      console.error(`🚫 Rate limit check failed for ${symbol}:`, error.message);
      // If we have cached data (even expired), use it
      if (cached) {
        console.log(`⚠️ Using expired cache due to rate limit for ${symbol}`);
        return {
          symbol: cached.symbol,
          price: cached.price,
          change: cached.change,
          changePercent: cached.changePercent,
          volume: cached.volume,
          previousClose: cached.previousClose,
          open: cached.open,
          dayHigh: cached.dayHigh,
          dayLow: cached.dayLow,
        };
      }
      throw error; // If no cache, propagate the error
    }
    
    // Fetch from Yahoo Finance
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
    const response = await axios.get(url, {
      params: {
        interval: '1d',
        range: '1d',
      },
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
      timeout: 10000,
    });

    const result = response.data.chart.result[0];
    const meta = result.meta;

    const stockData: StockData = {
      symbol,
      price: meta.regularMarketPrice || meta.previousClose || 0,
      change: meta.regularMarketPrice - meta.previousClose || 0,
      changePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100 || 0,
      volume: meta.regularMarketVolume || 0,
      previousClose: meta.previousClose,
      open: meta.regularMarketOpen,
      dayHigh: meta.regularMarketDayHigh,
      dayLow: meta.regularMarketDayLow,
    };

    // Cache the data
    cachePrice({
      symbol,
      price: stockData.price,
      change: stockData.change,
      changePercent: stockData.changePercent,
      volume: stockData.volume,
    });

    // Record successful API request
    rateLimitTracker.recordRequest(1);

    return stockData;
  } catch (error: any) {
    console.error(`❌ Error fetching ${symbol}:`, error);
    
    // Record failed request
    rateLimitTracker.recordFailure(error.message || 'Unknown error');
    
    // Return cached data even if expired
    const cached = getCachedPrice(symbol) as any;
    if (cached) {
      console.log(`⚠️ Using expired cache for ${symbol}`);
      return {
        symbol: cached.symbol,
        price: cached.price,
        change: cached.change,
        changePercent: cached.change_percent,
        volume: cached.volume,
      };
    }
    
    return null;
  }
};

// Fetch multiple stocks (with rate limiting and delays)
export const fetchMultipleStocks = async (symbols: string[]): Promise<StockData[]> => {
  console.log(`📊 Fetching ${symbols.length} stocks...`);
  const results: StockData[] = [];
  
  // Fetch sequentially with delays to avoid rate limiting
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    try {
      const data = await fetchStockData(symbol);
      if (data) {
        results.push(data);
      }
      
      // Add delay only for fresh API requests (not cached)
      if (i < symbols.length - 1) {
        const cached = getCachedPrice(symbol) as any;
        if (!cached) {
          // Only delay if we made an actual API request
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
    } catch (error) {
      console.error(`❌ Error fetching ${symbol}:`, error);
    }
    
    // Log progress
    console.log(`✅ Fetched ${i + 1}/${symbols.length} stocks`);
  }
  
  // Log final API statistics
  logApiStats();
  
  return results;
};

// Get historical data for charts
export const fetchHistoricalData = async (
  symbol: string,
  range: '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y' = '1mo'
): Promise<{ timestamps: number[]; prices: number[] } | null> => {
  try {
    // Check rate limit before making API request
    await checkRateLimit();
    
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
    const response = await axios.get(url, {
      params: {
        interval: range === '1d' ? '5m' : range === '5d' ? '15m' : '1d',
        range,
      },
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
      timeout: 10000,
    });

    const result = response.data.chart.result[0];
    const timestamps = result.timestamp;
    const prices = result.indicators.quote[0].close;

    // Filter out null values
    const validData = timestamps
      .map((ts: number, i: number) => ({
        timestamp: ts * 1000, // Convert to milliseconds
        price: prices[i],
      }))
      .filter((d: any) => d.price !== null);

    // Record successful request (historical data)
    rateLimitTracker.recordRequest(1);

    return {
      timestamps: validData.map((d: any) => d.timestamp),
      prices: validData.map((d: any) => d.price),
    };
  } catch (error: any) {
    console.error(`❌ Error fetching historical data for ${symbol}:`, error);
    rateLimitTracker.recordFailure(error.message || 'Historical data fetch failed');
    return null;
  }
};

// Search stocks (from local NSE list)
export const searchStocks = (query: string, allStocks: any[]) => {
  const lowerQuery = query.toLowerCase();
  return allStocks.filter(
    stock =>
      stock.symbol.toLowerCase().includes(lowerQuery) ||
      (stock.name && stock.name.toLowerCase().includes(lowerQuery)) ||
      (stock.company_name && stock.company_name.toLowerCase().includes(lowerQuery))
  );
};

// Fetch stock details including sector
export const fetchStockDetails = async (symbol: string): Promise<{ sector?: string; industry?: string; marketCap?: number } | null> => {
  try {
    // Check rate limit
    await checkRateLimit();

    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${symbol}`;
    const response = await axios.get(url, {
      params: {
        modules: 'assetProfile,summaryDetail',
      },
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
      timeout: 10000,
    });

    const result = response.data.quoteSummary.result[0];
    const profile = result.assetProfile || {};
    const summaryDetail = result.summaryDetail || {};

    rateLimitTracker.recordRequest(1);

    return {
      sector: profile.sector || undefined,
      industry: profile.industry || undefined,
      marketCap: summaryDetail.marketCap?.raw || undefined,
    };
  } catch (error: any) {
    console.error(`❌ Error fetching details for ${symbol}:`, error.message);
    rateLimitTracker.recordFailure(error.message || 'Details fetch failed');
    return null;
  }
};

// Get top gainers/losers
export const analyzeMarketMovers = (stocks: StockData[]) => {
  const gainers = [...stocks]
    .filter(s => s.changePercent > 0)
    .sort((a, b) => b.changePercent - a.changePercent)
    .slice(0, 10);

  const losers = [...stocks]
    .filter(s => s.changePercent < 0)
    .sort((a, b) => a.changePercent - b.changePercent)
    .slice(0, 10);

  const mostActive = [...stocks]
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 10);

  return { gainers, losers, mostActive };
};
