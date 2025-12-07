# StockIQ Mobile App - Development Context

## 📋 Project Overview
**Current System**: Python/Streamlit web app for NSE stock analysis
**Goal**: Build React Native mobile app that uses existing Python backend via API

## 🏗️ Architecture (Offline-First Mobile App)

### **Mobile App Strategy**
- **Local SQLite Database** on phone for all user data (portfolio, watchlist, cached stocks)
- **API calls** only for real-time stock prices and analysis
- **Works offline** - View portfolio, cached data without internet
- **Sync when online** - Fetch fresh data, push changes

### Mobile Database Schema (SQLite on Phone)
```sql
-- User session
users (id, username, email, token, last_sync)

-- Portfolio (local storage)
portfolio (id, symbol, company_name, quantity, buy_price, buy_date, sector, market_cap)

-- Watchlist
watchlist (id, symbol, company_name, added_at, sector)

-- Stock cache (24hr TTL)
stock_cache (symbol, price, change, change_percent, volume, last_updated)

-- Price alerts
price_alerts (id, symbol, target_price, condition, triggered, created_at)

-- Analysis cache
analysis_cache (symbol, technical_score, ml_prediction, recommendation, cached_at)
```

### Server Database Schema (For API backend)
- **users.db** (SQLite on server - shared with Streamlit app)
  - users: username, password_hash, email, email_verified, email_consent, created_at
  - user_portfolios: username, symbol, quantity, buy_price, buy_date
  - verification_tokens: email, token, created_at

### Core Python Files
1. **app.py** - Main Streamlit app, routing, authentication
2. **dashboard.py** - Portfolio dashboard, stock analysis UI
3. **analyzer.py** - Stock analysis engine (technical + ML predictions)
4. **recommendation_engine.py** - Generates personalized stock recommendations
5. **email_recommendations.py** - Automated daily email service
6. **email_verification.py** - Email verification system
7. **database_manager.py** - SQLite database operations
8. **config.py** - App configuration, theme, settings

### Data Files
- **nse_symbols.csv** - 243 NSE stocks (Symbol, Company Name, Sector, Market Cap)
- **market_analysis_cache.json** - Cached stock analysis (24hr TTL)
- **users.db** - SQLite database

### Key Features to Replicate in Mobile App
1. ✅ User Authentication (login/signup/email verification)
2. ✅ Portfolio Management (add/remove stocks, quantities)
3. ✅ Stock Analysis (technical indicators, ML predictions)
4. ✅ Personalized Recommendations (based on risk profile)
5. ✅ Daily Email Notifications
6. ✅ Stock Scanning (top gainers, sector analysis)

## 🆕 Features to Add in Mobile App

### Phase 1: Core Features
1. **Watchlist** - Track stocks without buying
   - Add/remove stocks
   - Price alerts
   - Sort by gain/loss
   
2. **Stock Screener**
   - Filter by: Market Cap, P/E Ratio, Sector, Price Range
   - Sort by: Price, Volume, % Change
   - Search functionality

3. **Enhanced Charts**
   - Interactive candlestick charts
   - Technical indicators overlay (RSI, MACD)
   - Zoom, pan, date range selection

4. **Price Alerts**
   - Set target price (above/below)
   - Push notifications when triggered
   - Email + in-app notifications

### Phase 2: Advanced Features
5. **Trade History & P&L**
   - Buy/Sell transactions
   - Realized/Unrealized gains
   - Tax calculation (STCG/LTCG)
   - Performance charts

6. **Portfolio Analytics**
   - Sector allocation pie chart
   - Performance vs NIFTY50
   - Risk metrics (beta, volatility)
   - Dividend tracking

7. **News Integration**
   - Latest news per stock
   - Market news feed
   - Earnings calendar

8. **Multi-Portfolio**
   - Create separate portfolios (e.g., Long-term, Trading)
   - Compare performance
   - Switch between portfolios

### Phase 3: Social & Premium
9. **Social Features**
   - Share portfolio performance
   - Follow other users
   - Community discussions

10. **Backtesting**
    - Test strategies on historical data
    - Performance metrics
    - Risk analysis

## 🔌 API Endpoints to Create (FastAPI)

### Authentication
```
POST /api/auth/register
POST /api/auth/login
POST /api/auth/verify-email
POST /api/auth/resend-verification
GET  /api/auth/user
```

### Portfolio
```
GET    /api/portfolio
POST   /api/portfolio/add
DELETE /api/portfolio/remove/{symbol}
PATCH  /api/portfolio/update/{symbol}
GET    /api/portfolio/analytics
```

### Stocks
```
GET  /api/stocks
GET  /api/stocks/{symbol}
GET  /api/stocks/{symbol}/analysis
GET  /api/stocks/scan/top-gainers
GET  /api/stocks/scan/sectors
POST /api/stocks/screener
```

### Watchlist
```
GET    /api/watchlist
POST   /api/watchlist/add
DELETE /api/watchlist/remove/{symbol}
```

### Alerts
```
GET    /api/alerts
POST   /api/alerts/create
DELETE /api/alerts/delete/{id}
PATCH  /api/alerts/update/{id}
```

### Recommendations
```
GET /api/recommendations
GET /api/recommendations/personalized
```

### News
```
GET /api/news/market
GET /api/news/stock/{symbol}
```

## 📊 Data Models (TypeScript Interfaces)

```typescript
interface User {
  username: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

interface Stock {
  symbol: string;
  companyName: string;
  sector: string;
  marketCap: string;
  currentPrice: number;
  change: number;
  changePercent: number;
}

interface PortfolioHolding {
  symbol: string;
  companyName: string;
  quantity: number;
  buyPrice: number;
  buyDate: string;
  currentPrice: number;
  currentValue: number;
  gainLoss: number;
  gainLossPercent: number;
}

interface StockAnalysis {
  symbol: string;
  technicalScore: number;
  fundamentalScore: number;
  mlPrediction: number;
  recommendation: 'Strong Buy' | 'Buy' | 'Hold' | 'Sell' | 'Strong Sell';
  targetPrice: number;
  indicators: {
    rsi: number;
    macd: number;
    sma20: number;
    sma50: number;
  };
}

interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
  triggered: boolean;
  createdAt: string;
}

interface WatchlistItem {
  symbol: string;
  companyName: string;
  addedAt: string;
  currentPrice: number;
  change: number;
}
```

## 🎨 Design Guidelines

### Color Scheme
- Primary: `#667eea` (Purple)
- Secondary: `#764ba2` (Deep Purple)
- Success: `#10b981` (Green)
- Danger: `#ef4444` (Red)
- Background: `#f3f4f6` (Light Gray)
- Text: `#1f2937` (Dark Gray)

### Key UI Components
1. **Bottom Tab Navigation**
   - Home (Portfolio overview)
   - Explore (Stock screener)
   - Watchlist
   - Alerts
   - Profile

2. **Home Screen**
   - Portfolio value card (big)
   - Today's gain/loss
   - Holdings list
   - Quick actions (Add stock, View analytics)

3. **Stock Detail Screen**
   - Price chart (interactive)
   - Key metrics cards
   - Technical indicators
   - News feed
   - Add to portfolio/watchlist buttons

4. **Screener Screen**
   - Filter chips (Market Cap, Sector, etc.)
   - Sort dropdown
   - Search bar
   - Results list (infinite scroll)

## 🔒 Security Considerations
1. JWT tokens for authentication
2. Secure storage (react-native-keychain)
3. API rate limiting
4. Input validation on both frontend and backend
5. HTTPS only
6. Password hashing (bcrypt)

## 📦 Tech Stack

### Backend (Keep existing Python)
- Python 3.10+
- FastAPI (new - API layer)
- SQLite (existing database)
- yfinance (stock data)
- pandas, numpy (analysis)
- scikit-learn (ML predictions)

### Mobile App (New)
- React Native
- TypeScript
- React Navigation
- React Query (data fetching)
- Zustand (state management)
- Victory Native (charts)
- React Native Paper (UI components)

## 📝 Development Phases

### Phase 1: API Backend (Week 1)
- [ ] Create FastAPI project structure
- [ ] Implement authentication endpoints
- [ ] Implement portfolio endpoints
- [ ] Implement stocks endpoints
- [ ] Test all endpoints with Postman

### Phase 2: Mobile Core (Week 2)
- [ ] Setup React Native project
- [ ] Authentication screens
- [ ] Portfolio screen
- [ ] Stock detail screen
- [ ] API integration

### Phase 3: Advanced Features (Week 3)
- [ ] Watchlist
- [ ] Stock screener
- [ ] Price alerts
- [ ] Push notifications

### Phase 4: Polish (Week 4)
- [ ] Charts & visualizations
- [ ] News integration
- [ ] Performance optimization
- [ ] Testing & bug fixes

## 🚀 Deployment

### Backend API
- Deploy on Railway.app or Render.com
- Free tier available
- Automatic HTTPS
- Environment variables for secrets

### Mobile App
- Development: Expo Go
- Production: Build APK for Android
- Optional: Publish to Play Store

## 📞 Email Configuration
```
SMTP Server: smtp.gmail.com
Port: 587
Sender: lalithcspersonal@gmail.com
App Password: hkkn hsiv libk aubq
```

## 🎯 Success Metrics
1. App loads in < 2 seconds
2. API response time < 500ms
3. Offline-first architecture
4. 60 FPS animations
5. Bundle size < 30MB

## 📚 Documentation to Reference
- React Native: https://reactnative.dev/
- FastAPI: https://fastapi.tiangolo.com/
- React Navigation: https://reactnavigation.org/
- Victory Native: https://commerce.nearform.com/open-source/victory-native/

---

**Last Updated**: December 7, 2025
**Current Version**: v1.0 (Streamlit Web App)
**Target Version**: v2.0 (React Native Mobile App)
