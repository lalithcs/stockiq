# 🚀 StockIQ Mobile - Backend-Free Version

## 🎯 Architecture (Simplified - No Backend Needed!)

```
Mobile App (React Native)
├── SQLite Database (on phone)
│   ├── Portfolio holdings
│   ├── Watchlist
│   ├── Price alerts
│   └── Stock cache
│
└── Direct API Calls
    ├── Yahoo Finance (stock prices)
    ├── News API (optional)
    └── No login/auth needed
```

## ✅ What You Get

- ✅ Full stock portfolio tracking
- ✅ Real-time stock prices
- ✅ Watchlist
- ✅ Price alerts (local notifications)
- ✅ Stock screener with filters
- ✅ Interactive charts
- ✅ Works completely offline
- ✅ Fast & simple
- ✅ No hosting costs

## 📱 Features to Build

### Week 1: Core App
1. **Home Screen**
   - Portfolio overview (total value, gain/loss)
   - List of holdings
   - Pull to refresh prices

2. **Stock Search & Detail**
   - Search 243 NSE stocks
   - Stock detail with chart
   - Add to portfolio/watchlist
   - Company info

3. **Add Stock Screen**
   - Enter quantity, buy price, date
   - Save to SQLite

### Week 2: Advanced Features
4. **Watchlist**
   - Star stocks to watch
   - Quick view prices
   - Add to portfolio from watchlist

5. **Stock Screener**
   - Filter by market cap, sector
   - Sort by price change
   - Search functionality

6. **Price Alerts**
   - Set target prices
   - Local push notifications
   - Manage alerts list

### Week 3: Polish
7. **Charts & Analytics**
   - Interactive price charts
   - Technical indicators
   - Portfolio performance chart

8. **Settings**
   - Theme (light/dark)
   - Currency format
   - Notification preferences

## 💾 SQLite Schema (Phone Only)

```sql
-- Portfolio
CREATE TABLE portfolio (
  id INTEGER PRIMARY KEY,
  symbol TEXT NOT NULL,
  company_name TEXT,
  quantity REAL,
  buy_price REAL,
  buy_date TEXT,
  sector TEXT,
  market_cap TEXT
);

-- Watchlist
CREATE TABLE watchlist (
  id INTEGER PRIMARY KEY,
  symbol TEXT NOT NULL,
  company_name TEXT,
  added_at TEXT,
  sector TEXT
);

-- Price cache (24hr)
CREATE TABLE price_cache (
  symbol TEXT PRIMARY KEY,
  price REAL,
  change REAL,
  change_percent REAL,
  volume INTEGER,
  last_updated TEXT
);

-- Price alerts
CREATE TABLE price_alerts (
  id INTEGER PRIMARY KEY,
  symbol TEXT,
  target_price REAL,
  condition TEXT, -- 'above' or 'below'
  triggered INTEGER DEFAULT 0,
  created_at TEXT
);
```

## 🌐 How to Get Stock Data (No Backend!)

### Yahoo Finance API (Free, No Auth)
```typescript
// Get stock price
const fetchStockPrice = async (symbol: string) => {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}.NS`;
  const response = await fetch(url);
  const data = await response.json();
  return data.chart.result[0].meta.regularMarketPrice;
};

// Get multiple stocks
const fetchMultipleStocks = async (symbols: string[]) => {
  const promises = symbols.map(s => fetchStockPrice(s));
  return await Promise.all(promises);
};
```

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd E:\StockIQMobile
npm install expo-sqlite axios zustand @tanstack/react-query react-native-paper
```

### 2. Run App
```bash
npm start
```

Press `w` for web or scan QR with Expo Go app

## 📂 Project Structure

```
E:\StockIQMobile\
├── app/
│   ├── (tabs)/          # Bottom tab screens
│   │   ├── index.tsx    # Home (Portfolio)
│   │   ├── explore.tsx  # Stock Screener
│   │   ├── watchlist.tsx
│   │   ├── alerts.tsx
│   │   └── profile.tsx
│   └── stock/[symbol].tsx  # Stock detail
│
├── components/
│   ├── StockCard.tsx
│   ├── PortfolioSummary.tsx
│   ├── StockChart.tsx
│   └── AddStockModal.tsx
│
├── services/
│   ├── database.ts      # SQLite operations
│   ├── yahooFinance.ts  # Fetch stock data
│   └── notifications.ts # Local alerts
│
├── store/
│   └── portfolioStore.ts  # Zustand state
│
└── constants/
    ├── stocks.ts        # NSE symbols list
    └── colors.ts        # Theme
```

## 💡 Key Implementation Details

### 1. Database Service
```typescript
// services/database.ts
import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('stockiq.db');

export const initDB = () => {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS portfolio (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      company_name TEXT,
      quantity REAL,
      buy_price REAL,
      buy_date TEXT
    );
  `);
};

export const addStock = (stock: Stock) => {
  return db.runSync(
    'INSERT INTO portfolio (symbol, company_name, quantity, buy_price, buy_date) VALUES (?, ?, ?, ?, ?)',
    [stock.symbol, stock.companyName, stock.quantity, stock.buyPrice, stock.buyDate]
  );
};

export const getPortfolio = () => {
  return db.getAllSync('SELECT * FROM portfolio');
};
```

### 2. Yahoo Finance Service
```typescript
// services/yahooFinance.ts
export const fetchStockData = async (symbol: string) => {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}.NS`
    );
    const data = await response.json();
    const result = data.chart.result[0];
    
    return {
      symbol,
      price: result.meta.regularMarketPrice,
      change: result.meta.regularMarketChange,
      changePercent: result.meta.regularMarketChangePercent,
      volume: result.meta.regularMarketVolume,
    };
  } catch (error) {
    console.error('Error fetching stock:', error);
    return null;
  }
};
```

### 3. State Management
```typescript
// store/portfolioStore.ts
import { create } from 'zustand';

interface PortfolioStore {
  holdings: Stock[];
  addHolding: (stock: Stock) => void;
  removeHolding: (id: number) => void;
  refreshPrices: () => Promise<void>;
}

export const usePortfolioStore = create<PortfolioStore>((set, get) => ({
  holdings: [],
  
  addHolding: (stock) => {
    addStock(stock);
    set({ holdings: [...get().holdings, stock] });
  },
  
  refreshPrices: async () => {
    const holdings = get().holdings;
    const symbols = holdings.map(h => h.symbol);
    const prices = await fetchMultipleStocks(symbols);
    // Update state with new prices
  },
}));
```

## 🎨 UI Components

### Home Screen (Portfolio)
- Total portfolio value card
- Today's gain/loss (green/red)
- List of holdings
- Pull-to-refresh
- Add stock button

### Stock Detail Screen
- Price chart (7 days, 1 month, 1 year)
- Current price (big)
- Change % (color coded)
- Volume, Market cap
- Add to portfolio/watchlist buttons

## 📦 Dependencies

```json
{
  "dependencies": {
    "expo": "~52.0.0",
    "expo-sqlite": "~15.0.0",
    "axios": "^1.7.0",
    "zustand": "^5.0.0",
    "@tanstack/react-query": "^5.0.0",
    "react-native-paper": "^5.12.0",
    "react-native-chart-kit": "^6.12.0",
    "@expo/vector-icons": "^14.0.0"
  }
}
```

## 🔔 Local Notifications

```typescript
// services/notifications.ts
import * as Notifications from 'expo-notifications';

export const scheduleAlert = async (stock: string, price: number) => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Price Alert: ${stock}`,
      body: `${stock} has reached ₹${price}`,
    },
    trigger: null, // Immediate
  });
};

// Check alerts every hour
setInterval(checkPriceAlerts, 3600000);
```

## 🚀 Build & Deploy

### Test on Phone
```bash
npm start
# Scan QR with Expo Go
```

### Build APK (Android)
```bash
eas build -p android --profile preview
```

### Build for iOS (needs Mac)
```bash
eas build -p ios
```

## ⚡ Later: Add Backend (Phase 2)

When you want:
- Multiple users with login
- Portfolio sync across devices
- Personalized ML recommendations
- Email notifications

Then we'll add:
- FastAPI backend
- JWT authentication
- Cloud database sync
- Recommendation engine

## 📝 Next Steps

**Start new chat and say:**
```
Let's build a React Native stock portfolio app (backend-free).

Project: E:\StockIQMobile\
Architecture: SQLite on phone + Direct Yahoo Finance API calls
No login needed (single user)

First: Set up SQLite database with portfolio, watchlist, alerts tables
Then: Create Home screen with portfolio list

[Attach: E:\StockIQMobile\BACKEND_FREE_PLAN.md]
```

---

**Ready to build! Much faster without backend complexity.** 🚀
