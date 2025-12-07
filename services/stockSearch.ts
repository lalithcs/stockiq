import axios from 'axios';
import { executeSql, queryAll } from './database';

interface Stock {
  symbol: string;
  name: string;
  exchange: string;
  sector?: string;
}

// Search in local database first, then fetch from Yahoo Finance if not found
export async function searchAndFetchStock(query: string): Promise<Stock[]> {
  const normalizedQuery = query.toUpperCase().trim();
  
  // First, search in local stocks
  const localResults = await searchLocalStocks(normalizedQuery);
  
  if (localResults.length > 0) {
    return localResults;
  }
  
  // If not found locally, try to fetch from Yahoo Finance API
  return await fetchFromYahooAPI(normalizedQuery);
}

// Search in local database and JSON files
async function searchLocalStocks(query: string): Promise<Stock[]> {
  try {
    const results: Stock[] = [];
    
    // Search in NSE stocks
    try {
      const nseStocks = require('../assets/nse_stocks.json');
      const nseMatches = nseStocks.filter((stock: Stock) => 
        stock.symbol.toUpperCase().includes(query) ||
        stock.name.toUpperCase().includes(query)
      );
      results.push(...nseMatches);
    } catch (e) {
      console.log('NSE stocks file not found');
    }
    
    // Search in BSE stocks
    try {
      const bseStocks = require('../assets/bse_stocks.json');
      const bseMatches = bseStocks.filter((stock: Stock) => 
        stock.symbol.toUpperCase().includes(query) ||
        stock.name.toUpperCase().includes(query)
      );
      results.push(...bseMatches);
    } catch (e) {
      console.log('BSE stocks file not found');
    }
    
    // Search in discovered stocks (database)
    const discovered = queryAll(
      'SELECT symbol, name, exchange, sector FROM discovered_stocks WHERE symbol LIKE ? OR name LIKE ?',
      [`%${query}%`, `%${query}%`]
    ) as Stock[];
    results.push(...discovered);
    
    // Remove duplicates and limit
    const uniqueResults = results.filter((stock, index, self) => 
      index === self.findIndex((s) => s.symbol === stock.symbol)
    );
    
    return uniqueResults.slice(0, 20);
  } catch (error) {
    console.error('Error searching local stocks:', error);
    return [];
  }
}

// Fetch stock from Yahoo Finance API
async function fetchFromYahooAPI(query: string): Promise<Stock[]> {
  try {
    const results: Stock[] = [];
    
    // Try with .NS suffix (NSE)
    const nseSymbol = query.includes('.') ? query : `${query}.NS`;
    const nseStock = await verifyStockExists(nseSymbol, 'NSE');
    if (nseStock) results.push(nseStock);
    
    // Try with .BO suffix (BSE)
    const bseSymbol = query.includes('.') ? query : `${query}.BO`;
    const bseStock = await verifyStockExists(bseSymbol, 'BSE');
    if (bseStock) results.push(bseStock);
    
    // Save to local database for future searches
    for (const stock of results) {
      await saveStockToDatabase(stock);
    }
    
    return results;
  } catch (error) {
    console.error('Error fetching from Yahoo API:', error);
    return [];
  }
}

// Verify if stock exists by fetching its data
async function verifyStockExists(symbol: string, exchange: string): Promise<Stock | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 5000
    });

    const result = response.data?.chart?.result?.[0];
    if (!result || !result.meta) {
      return null;
    }

    const meta = result.meta;
    return {
      symbol: symbol,
      name: meta.longName || meta.shortName || symbol.replace(/\.(NS|BO)/, ''),
      exchange: exchange,
      sector: meta.sector || 'Other'
    };
  } catch (error) {
    // Stock doesn't exist or API error
    return null;
  }
}

// Save discovered stock to local database
async function saveStockToDatabase(stock: Stock): Promise<void> {
  try {
    await executeSql(
      `INSERT OR REPLACE INTO discovered_stocks (symbol, name, exchange, sector, discovered_at) 
       VALUES (?, ?, ?, ?, ?)`,
      [stock.symbol, stock.name, stock.exchange, stock.sector || 'Other', new Date().toISOString()]
    );
    console.log('✅ Saved stock to database:', stock.symbol);
  } catch (error) {
    console.error('Error saving stock:', error);
  }
}

// Get all discovered stocks
export async function getDiscoveredStocks(): Promise<Stock[]> {
  try {
    const result = queryAll(
      'SELECT symbol, name, exchange, sector FROM discovered_stocks ORDER BY discovered_at DESC',
      []
    ) as Stock[];
    return result || [];
  } catch (error) {
    console.error('Error getting discovered stocks:', error);
    return [];
  }
}
