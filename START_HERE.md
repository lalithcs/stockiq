# 🚀 StockIQ Mobile - Start Here

## 📋 Quick Summary

**Goal**: Build a React Native mobile stock market app with offline-first architecture

**Architecture**:
- 📱 **Mobile App**: React Native + TypeScript + Expo
- 💾 **Local Database**: SQLite on phone (portfolio, watchlist, cache)
- 🌐 **Backend API**: FastAPI (stock prices, analysis, auth)
- 🔄 **Strategy**: Offline-first, sync when online

## 📁 What You Have

```
E:\StockIQMobile\
├── MOBILE_APP_CONTEXT.md  ← Full technical details
├── SETUP.md               ← Setup instructions
├── START_HERE.md          ← This file
├── nse_symbols.csv        ← 243 NSE stocks
├── app/                   ← React Native code (Expo Router)
├── components/            ← UI components
└── package.json           ← Dependencies
```

## ✅ Already Done

1. ✅ Expo app created with TypeScript
2. ✅ Context documents with full architecture
3. ✅ Stock symbols CSV (243 NSE stocks)
4. ✅ Project structure ready

## 🎯 What to Build

### Phase 1: Backend API (FastAPI)
**Location**: `E:\StockIQMobile\backend\`

**Endpoints to create**:
```python
POST /api/auth/login          # User login, returns JWT
POST /api/auth/register       # User signup
GET  /api/stocks/prices       # Get multiple stock prices
GET  /api/stocks/{symbol}     # Get single stock details
GET  /api/stocks/{symbol}/analysis  # ML analysis & recommendation
POST /api/portfolio/sync      # Sync portfolio from phone
GET  /api/recommendations     # Personalized recommendations
```

**Tech Stack**:
- FastAPI (Python framework)
- SQLite (reuse existing users.db from Streamlit app)
- yfinance (stock data)
- JWT for authentication
- Runs on http://localhost:8000

### Phase 2: Mobile App (React Native)
**Location**: `E:\StockIQMobile\app\`

**Screens to create**:
1. **Auth Screens**
   - Login screen
   - Signup screen
   - Email verification

2. **Main App (Bottom Tabs)**
   - 🏠 Home: Portfolio overview
   - 📊 Explore: Stock screener
   - ⭐ Watchlist: Saved stocks
   - 🔔 Alerts: Price notifications
   - 👤 Profile: Settings

3. **Detail Screens**
   - Stock detail with chart
   - Add to portfolio
   - Analytics view

**Tech Stack**:
- React Native (Expo)
- TypeScript
- Expo SQLite (local database)
- React Query (API calls)
- Zustand (state management)
- React Native Paper (UI components)

## 🏗️ How It Works

### On App Launch (Offline-First)
```
1. App opens → Load data from local SQLite
2. Show portfolio immediately (even offline)
3. In background: Fetch fresh prices from API
4. Update UI when data arrives
5. If offline: Show last cached data
```

### When User Adds Stock
```
1. Save to local SQLite immediately
2. UI updates instantly
3. In background: Sync to server API
4. If offline: Queue for later sync
```

### Data Flow
```
Mobile SQLite (Phone)
    ↓
Portfolio: [TCS, INFY, RELIANCE]
    ↓
API Call: GET /api/stocks/prices?symbols=TCS,INFY,RELIANCE
    ↓
Server (FastAPI) → yfinance → Returns prices
    ↓
Update local cache with new prices
    ↓
Refresh UI
```

## 📦 Installation

### Mobile App
```bash
cd E:\StockIQMobile
npm install
npm start
```

Press `w` for web browser or `a` for Android emulator

### Backend (to be created)
```bash
cd E:\StockIQMobile\backend
pip install fastapi uvicorn yfinance python-jose[cryptography] passlib[bcrypt]
python main.py
```

## 🎨 Design System

**Colors**:
- Primary: `#667eea` (Purple)
- Secondary: `#764ba2`
- Success: `#10b981` (Green)
- Danger: `#ef4444` (Red)
- Background: `#f8f9fa`

**Typography**:
- Heading: Bold, 24-32px
- Body: Regular, 16px
- Small: Regular, 14px

**Components**:
- Bottom tab navigation (5 tabs)
- Cards with shadows
- Pull-to-refresh lists
- Loading skeletons
- Toast notifications

## 🔐 Authentication Flow

```
1. User opens app
   ↓
2. Check local SQLite for saved token
   ↓
3. If token exists → Auto login
   ↓
4. If no token → Show login screen
   ↓
5. User logs in → Get JWT from API
   ↓
6. Save token to SQLite + SecureStore
   ↓
7. Load portfolio from API
   ↓
8. Save to local SQLite
   ↓
9. Show home screen
```

## 📱 Features to Build

### Phase 1 (Core - Week 1)
- [ ] FastAPI backend with auth endpoints
- [ ] Login/Signup screens
- [ ] Portfolio screen with local SQLite
- [ ] Stock list with search
- [ ] Add/remove stocks

### Phase 2 (Enhanced - Week 2)
- [ ] Watchlist feature
- [ ] Stock screener with filters
- [ ] Interactive charts (Victory Native)
- [ ] Price alerts
- [ ] Push notifications

### Phase 3 (Advanced - Week 3)
- [ ] Trade history & P&L tracking
- [ ] Portfolio analytics & charts
- [ ] News integration
- [ ] Multi-portfolio support
- [ ] Social features (share portfolio)

## 🚀 Next Steps for New Chat

**Copy/paste this into new chat**:
```
I'm building a React Native stock market app with offline-first architecture.

Context:
- Mobile app uses local SQLite for portfolio/watchlist
- API backend (FastAPI) provides stock prices & analysis
- All code in E:\StockIQMobile\

Let's start by building the FastAPI backend.

[Attach these files]:
1. E:\StockIQMobile\MOBILE_APP_CONTEXT.md
2. E:\StockIQMobile\START_HERE.md

First task: Create backend folder structure with FastAPI endpoints for authentication and stock data.
```

## 📚 Key Files to Reference

From original project (`C:\Users\pc\project\stockmarketanalyzer\`):
- `database_manager.py` - SQLite operations (reuse this!)
- `analyzer.py` - Stock analysis logic
- `recommendation_engine.py` - ML predictions
- `users.db` - User database (share with API)

## 💡 Pro Tips

1. **Test on Real Device**: Use Expo Go app for best experience
2. **Hot Reload**: Changes appear instantly, no rebuild needed
3. **Debug**: Shake phone to open dev menu
4. **SQLite Viewer**: Use DB Browser for SQLite to inspect database
5. **API Testing**: Use Postman or Thunder Client VS Code extension

## 🆘 Common Issues

**Port already in use?**
```bash
npx expo start --clear
```

**Can't connect to API?**
- Make sure FastAPI is running on http://localhost:8000
- Use your PC's IP address on phone: `http://192.168.x.x:8000`
- Or use Expo tunnel: `npx expo start --tunnel`

**SQLite not working?**
```bash
npx expo install expo-sqlite
```

**App crashes on startup?**
```bash
npm start -- --clear
```

## 🎯 Success Metrics

- [ ] App loads in < 2 seconds
- [ ] Works fully offline (view portfolio)
- [ ] Smooth 60 FPS scrolling
- [ ] API calls < 500ms
- [ ] < 30MB app size

---

**Status**: Project initialized, ready to start coding! 🚀

**Next**: Start building FastAPI backend
