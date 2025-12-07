const axios = require('axios');
const SQLite = require('expo-sqlite');

// Open database
const db = SQLite.openDatabaseSync('stockiq.db');

// Major stocks list
const MAJOR_STOCKS = [
  'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS',
  'HINDUNILVR.NS', 'ITC.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'KOTAKBANK.NS',
  'LT.NS', 'AXISBANK.NS', 'ASIANPAINT.NS', 'MARUTI.NS', 'TITAN.NS',
  'BAJFINANCE.NS', 'HCLTECH.NS', 'ULTRACEMCO.NS', 'WIPRO.NS', 'NESTLEIND.NS',
  'SUNPHARMA.NS', 'TATASTEEL.NS', 'ADANIPORTS.NS', 'ONGC.NS', 'NTPC.NS',
  'POWERGRID.NS', 'JSWSTEEL.NS', 'M&M.NS', 'TECHM.NS', 'TATAMOTORS.NS',
  'BAJAJFINSV.NS', 'INDUSINDBK.NS', 'DRREDDY.NS', 'DIVISLAB.NS', 'GRASIM.NS',
  'CIPLA.NS', 'COALINDIA.NS', 'EICHERMOT.NS', 'HEROMOTOCO.NS', 'HINDALCO.NS',
  'BPCL.NS', 'BRITANNIA.NS', 'SHREECEM.NS', 'UPL.NS', 'APOLLOHOSP.NS',
  'ADANIENT.NS', 'TATACONSUM.NS', 'DABUR.NS', 'GODREJCP.NS', 'VEDL.NS',
  'IOC.NS', 'HAVELLS.NS', 'PIDILITIND.NS', 'BERGEPAINT.NS', 'DLF.NS',
  'SIEMENS.NS', 'ABB.NS', 'BOSCHLTD.NS', 'MARICO.NS', 'COLPAL.NS',
];

async function fetchStockSector(symbol) {
  try {
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${symbol}`;
    const response = await axios.get(url, {
      params: { modules: 'assetProfile,price,summaryDetail' },
      headers: { 'User-Agent': 'Mozilla/5.0' },
      timeout: 10000,
    });

    const result = response.data.quoteSummary.result[0];
    const profile = result.assetProfile || {};
    const price = result.price || {};
    const summaryDetail = result.summaryDetail || {};

    return {
      symbol,
      name: price.longName || price.shortName || symbol,
      sector: profile.sector || 'Other',
      industry: profile.industry || '',
      marketCap: summaryDetail.marketCap?.raw || 0,
      exchange: symbol.includes('.NS') ? 'NSE' : 'BSE',
    };
  } catch (error) {
    console.error(`❌ ${symbol}: ${error.message}`);
    return null;
  }
}

async function buildDatabase() {
  console.log('🏗️ Building stock database...\n');
  
  // Create table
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

  let successCount = 0;
  const total = MAJOR_STOCKS.length;

  for (let i = 0; i < MAJOR_STOCKS.length; i++) {
    const symbol = MAJOR_STOCKS[i];
    const percentage = Math.round(((i + 1) / total) * 100);
    
    // Check if exists
    const existing = db.getFirstSync('SELECT * FROM stocks_master WHERE symbol = ?', [symbol]);
    if (existing) {
      console.log(`[${percentage}%] ${i + 1}/${total} - ${symbol} (cached)`);
      successCount++;
      continue;
    }

    // Fetch from Yahoo
    const stockInfo = await fetchStockSector(symbol);
    
    if (stockInfo) {
      db.runSync(
        `INSERT INTO stocks_master (symbol, name, sector, industry, market_cap, exchange)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [stockInfo.symbol, stockInfo.name, stockInfo.sector, stockInfo.industry, stockInfo.marketCap, stockInfo.exchange]
      );
      console.log(`[${percentage}%] ${i + 1}/${total} - ${stockInfo.name} (${stockInfo.sector})`);
      successCount++;
    } else {
      console.log(`[${percentage}%] ${i + 1}/${total} - ${symbol} (failed)`);
    }

    // Delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 1500));
  }

  console.log(`\n✅ Done! ${successCount}/${total} stocks added`);
}

buildDatabase().catch(console.error);
