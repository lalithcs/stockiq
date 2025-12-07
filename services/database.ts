import * as SQLite from 'expo-sqlite';

// Open database
export const db = SQLite.openDatabaseSync('stockiq.db');

// Initialize database tables
export const initDatabase = () => {
  try {
    // Portfolio table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS portfolio (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol TEXT NOT NULL,
        company_name TEXT,
        quantity REAL NOT NULL,
        buy_price REAL NOT NULL,
        buy_date TEXT NOT NULL,
        sector TEXT,
        market_cap TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Watchlist table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS watchlist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol TEXT NOT NULL UNIQUE,
        company_name TEXT,
        sector TEXT,
        added_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Price cache table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS price_cache (
        symbol TEXT PRIMARY KEY,
        price REAL,
        change REAL,
        change_percent REAL,
        volume INTEGER,
        last_updated TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Price alerts table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS price_alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol TEXT NOT NULL,
        target_price REAL NOT NULL,
        condition TEXT NOT NULL CHECK(condition IN ('above', 'below')),
        triggered INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Discovered stocks table (for dynamically found stocks)
    db.execSync(`
      CREATE TABLE IF NOT EXISTS discovered_stocks (
        symbol TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        exchange TEXT NOT NULL,
        sector TEXT,
        discovered_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Stocks master table (for comprehensive stock database with sectors)
    db.execSync(`
      CREATE TABLE IF NOT EXISTS stocks_master (
        symbol TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sector TEXT,
        industry TEXT,
        market_cap REAL,
        exchange TEXT NOT NULL,
        last_updated TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Check if we need to load pre-built stock data
    const stockCount = db.getFirstSync('SELECT COUNT(*) as count FROM stocks_master') as any;
    if (stockCount && stockCount.count === 0) {
      console.log('🔄 Loading pre-built stock data...');
      // Import and load will happen from App.tsx after database init
    }

    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Database initialization error:', error);
  }
};

// Portfolio operations
export const addToPortfolio = (stock: {
  symbol: string;
  companyName: string;
  quantity: number;
  buyPrice: number;
  buyDate: string;
  sector?: string;
  marketCap?: string;
}) => {
  console.log('💾 Database: Adding to portfolio:', stock);
  try {
    const result = db.runSync(
      `INSERT INTO portfolio (symbol, company_name, quantity, buy_price, buy_date, sector, market_cap)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        stock.symbol,
        stock.companyName,
        stock.quantity,
        stock.buyPrice,
        stock.buyDate,
        stock.sector || '',
        stock.marketCap || '',
      ]
    );
    console.log('✅ Database: Insert result:', result);
    return result;
  } catch (error) {
    console.error('❌ Database: Insert error:', error);
    throw error;
  }
};

export const getPortfolio = () => {
  console.log('📖 Database: Getting portfolio');
  try {
    const rows = db.getAllSync('SELECT * FROM portfolio ORDER BY created_at DESC');
    console.log('📖 Database: Found', rows.length, 'rows');
    const mapped = rows.map((row: any) => ({
      id: row.id,
      symbol: row.symbol,
      company_name: row.company_name,
      quantity: row.quantity,
      buy_price: row.buy_price,
      buy_date: row.buy_date,
      sector: row.sector,
      market_cap: row.market_cap,
      createdAt: row.created_at,
    }));
    console.log('✅ Database: Mapped portfolio:', mapped);
    return mapped;
  } catch (error) {
    console.error('❌ Database: Get portfolio error:', error);
    throw error;
  }
};

export const updatePortfolioStock = (id: number, quantity: number, buyPrice: number) => {
  return db.runSync(
    'UPDATE portfolio SET quantity = ?, buy_price = ? WHERE id = ?',
    [quantity, buyPrice, id]
  );
};

export const deleteFromPortfolio = (id: number) => {
  return db.runSync('DELETE FROM portfolio WHERE id = ?', [id]);
};

// Watchlist operations
export const addToWatchlist = (stock: {
  symbol: string;
  companyName: string;
  sector?: string;
}) => {
  return db.runSync(
    'INSERT OR IGNORE INTO watchlist (symbol, company_name, sector) VALUES (?, ?, ?)',
    [stock.symbol, stock.companyName, stock.sector || '']
  );
};

export const getWatchlist = () => {
  const rows = db.getAllSync('SELECT * FROM watchlist ORDER BY added_at DESC');
  return rows.map((row: any) => ({
    id: row.id,
    symbol: row.symbol,
    name: row.company_name,
    sector: row.sector,
    addedAt: row.added_at,
  }));
};

export const removeFromWatchlist = (id: number) => {
  return db.runSync('DELETE FROM watchlist WHERE id = ?', [id]);
};

export const isInWatchlist = (symbol: string): boolean => {
  const result = db.getFirstSync(
    'SELECT id FROM watchlist WHERE symbol = ?',
    [symbol]
  );
  return Boolean(result);
};

// Price cache operations
export const cachePrice = (data: {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
}) => {
  return db.runSync(
    `INSERT OR REPLACE INTO price_cache (symbol, price, change, change_percent, volume, last_updated)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`,
    [data.symbol, data.price, data.change, data.changePercent, data.volume]
  );
};

export const getCachedPrice = (symbol: string) => {
  return db.getFirstSync(
    `SELECT * FROM price_cache 
     WHERE symbol = ? AND datetime(last_updated) > datetime('now', '-24 hours')`,
    [symbol]
  );
};

export const getCachedPrices = (symbols: string[]) => {
  const placeholders = symbols.map(() => '?').join(',');
  return db.getAllSync(
    `SELECT * FROM price_cache 
     WHERE symbol IN (${placeholders}) AND datetime(last_updated) > datetime('now', '-24 hours')`,
    symbols
  );
};

// Price alerts operations
export const addPriceAlert = (alert: {
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
}) => {
  return db.runSync(
    'INSERT INTO price_alerts (symbol, target_price, condition) VALUES (?, ?, ?)',
    [alert.symbol, alert.targetPrice, alert.condition]
  );
};

export const getPriceAlerts = () => {
  const alerts = db.getAllSync('SELECT * FROM price_alerts ORDER BY created_at DESC');
  return alerts.map((alert: any) => ({
    id: alert.id,
    symbol: alert.symbol,
    targetPrice: alert.target_price,
    condition: alert.condition,
    isTriggered: Boolean(alert.triggered === 1),
    createdAt: alert.created_at,
  }));
};

export const markAlertTriggered = (id: number) => {
  return db.runSync('UPDATE price_alerts SET triggered = 1 WHERE id = ?', [id]);
};

export const deleteAlert = (id: number) => {
  return db.runSync('DELETE FROM price_alerts WHERE id = ?', [id]);
};

// Utility functions
export const clearAllData = () => {
  db.execSync('DELETE FROM portfolio');
  db.execSync('DELETE FROM watchlist');
  db.execSync('DELETE FROM price_cache');
  db.execSync('DELETE FROM price_alerts');
  console.log('All data cleared');
};

// Helper function for executing SQL (for other modules)
export const executeSql = (sql: string, params: any[] = []) => {
  return db.runSync(sql, params);
};

export const queryAll = (sql: string, params: any[] = []) => {
  return db.getAllSync(sql, params);
};

export const getStats = () => {
  const portfolioCount: any = db.getFirstSync('SELECT COUNT(*) as count FROM portfolio');
  const watchlistCount: any = db.getFirstSync('SELECT COUNT(*) as count FROM watchlist');
  const alertsCount: any = db.getFirstSync('SELECT COUNT(*) as count FROM price_alerts WHERE triggered = 0');
  const cacheCount: any = db.getFirstSync('SELECT COUNT(*) as count FROM price_cache');
  
  return {
    portfolioCount: portfolioCount?.count || 0,
    watchlistCount: watchlistCount?.count || 0,
    alertsCount: alertsCount?.count || 0,
    cacheSize: cacheCount?.count || 0,
  };
};
