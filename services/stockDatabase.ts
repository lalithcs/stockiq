import axios from 'axios';
import { db } from './database';
import { rateLimitTracker } from './rateLimitTracker';
import stocksData from '../assets/stocks_with_sectors.json';

interface StockInfo {
  symbol: string;
  name: string;
  sector?: string;
  industry?: string;
  marketCap?: number;
  exchange: string;
}

// Load pre-built stock data into database
export function loadPrebuiltStockData(forceReload: boolean = false): number {
  try {
    console.log('📦 Loading pre-built stock data...');
    
    let loadedCount = 0;
    
    for (const stock of stocksData) {
      try {
        // Check if already exists
        const existing = db.getFirstSync(
          'SELECT symbol FROM stocks_master WHERE symbol = ?',
          [stock.symbol]
        );
        
        if (!existing) {
          db.runSync(
            `INSERT INTO stocks_master (symbol, name, sector, industry, market_cap, exchange)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              stock.symbol,
              stock.name,
              stock.sector || 'Other',
              stock.industry || '',
              0,
              stock.exchange,
            ]
          );
          loadedCount++;
        } else if (forceReload) {
          // Update existing records with new sector data
          db.runSync(
            `UPDATE stocks_master 
             SET name = ?, sector = ?, industry = ?, exchange = ?
             WHERE symbol = ?`,
            [
              stock.name,
              stock.sector || 'Other',
              stock.industry || '',
              stock.exchange,
              stock.symbol,
            ]
          );
          loadedCount++;
        }
      } catch (error) {
        console.error(`Error loading ${stock.symbol}:`, error);
      }
    }
    
    console.log(`✅ Loaded/Updated ${loadedCount} stocks into database`);
    return loadedCount;
  } catch (error) {
    console.error('❌ Error loading pre-built stock data:', error);
    return 0;
  }
}

// Get stock info from master database
export function getStockInfo(symbol: string): StockInfo | null {
  try {
    const result = db.getFirstSync(
      'SELECT * FROM stocks_master WHERE symbol = ?',
      [symbol]
    ) as any;

    if (result) {
      return {
        symbol: result.symbol,
        name: result.name,
        sector: result.sector,
        industry: result.industry,
        marketCap: result.market_cap,
        exchange: result.exchange,
      };
    }
    return null;
  } catch (error) {
    console.error('Error getting stock info:', error);
    return null;
  }
}

// Search stocks with sector info
export function searchStocksWithSector(query: string): StockInfo[] {
  try {
    const lowerQuery = query.toLowerCase();
    const results = db.getAllSync(
      `SELECT * FROM stocks_master 
       WHERE LOWER(symbol) LIKE ? 
       OR LOWER(name) LIKE ? 
       OR LOWER(sector) LIKE ?
       LIMIT 20`,
      [`%${lowerQuery}%`, `%${lowerQuery}%`, `%${lowerQuery}%`]
    ) as any[];

    return results.map(r => ({
      symbol: r.symbol,
      name: r.name,
      sector: r.sector,
      industry: r.industry,
      marketCap: r.market_cap,
      exchange: r.exchange,
    }));
  } catch (error) {
    console.error('Error searching stocks:', error);
    return [];
  }
}

// Update portfolio stocks with sector info from master database
export function updatePortfolioSectors() {
  try {
    const portfolioStocks = db.getAllSync(
      'SELECT id, symbol FROM portfolio WHERE sector IS NULL OR sector = "" OR sector = "Other"'
    ) as any[];

    let updatedCount = 0;
    
    for (const stock of portfolioStocks) {
      const stockInfo = getStockInfo(stock.symbol);
      if (stockInfo && stockInfo.sector && stockInfo.sector !== 'Other') {
        db.runSync(
          'UPDATE portfolio SET sector = ? WHERE id = ?',
          [stockInfo.sector, stock.id]
        );
        updatedCount++;
      }
    }

    console.log(`✅ Updated ${updatedCount} portfolio stocks with sector info`);
    return updatedCount;
  } catch (error) {
    console.error('Error updating portfolio sectors:', error);
    return 0;
  }
}

// Get all stocks by sector
export function getStocksBySector(sector: string): StockInfo[] {
  try {
    const results = db.getAllSync(
      'SELECT * FROM stocks_master WHERE sector = ? ORDER BY name',
      [sector]
    ) as any[];

    return results.map(r => ({
      symbol: r.symbol,
      name: r.name,
      sector: r.sector,
      industry: r.industry,
      marketCap: r.market_cap,
      exchange: r.exchange,
    }));
  } catch (error) {
    console.error('Error getting stocks by sector:', error);
    return [];
  }
}

// Get all unique sectors
export function getAllSectors(): string[] {
  try {
    const results = db.getAllSync(
      'SELECT DISTINCT sector FROM stocks_master WHERE sector IS NOT NULL AND sector != "Other" ORDER BY sector'
    ) as any[];

    return results.map(r => r.sector);
  } catch (error) {
    console.error('Error getting sectors:', error);
    return [];
  }
}
