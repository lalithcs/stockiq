# StockIQ Mobile - Setup Guide

## 🎯 Project Structure

```
E:\StockIQMobile\
├── MOBILE_APP_CONTEXT.md    # Full project context (read this first!)
├── nse_symbols.csv           # 243 NSE stocks data
├── app/                      # React Native screens (Expo Router)
├── backend/                  # FastAPI backend (to be created)
└── components/               # Reusable UI components
```

## 📱 What's Been Set Up

✅ **Expo React Native app** with TypeScript
✅ **Project context file** with all architecture details
✅ **Stock symbols CSV** for reference

## 🚀 Next Steps

### Step 1: Run the Mobile App
```bash
cd E:\StockIQMobile
npm start
```
Then:
- Press `a` for Android emulator
- Press `w` for web browser
- Or scan QR code with Expo Go app on your phone

### Step 2: Create FastAPI Backend
The backend will be created in `E:\StockIQMobile\backend\` folder.

It will provide API endpoints for:
- Authentication (login, signup, verify email)
- Portfolio management
- Stock data & analysis
- Watchlist
- Price alerts
- Recommendations

### Step 3: Features to Implement

**Phase 1 (Week 1):**
- [ ] Authentication screens (Login, Signup)
- [ ] Portfolio screen
- [ ] Stock list screen
- [ ] Stock detail screen

**Phase 2 (Week 2):**
- [ ] Watchlist
- [ ] Stock screener with filters
- [ ] Interactive charts
- [ ] Price alerts

**Phase 3 (Week 3):**
- [ ] Trade history & P/L
- [ ] Portfolio analytics
- [ ] News integration
- [ ] Multi-portfolio support

## 📦 Tech Stack

### Mobile App
- **Framework**: Expo (React Native)
- **Language**: TypeScript
- **Navigation**: Expo Router (file-based)
- **State**: Zustand
- **API**: React Query
- **Charts**: Victory Native
- **UI**: React Native Paper

### Backend API
- **Framework**: FastAPI
- **Database**: SQLite (shared with Streamlit app)
- **Auth**: JWT tokens
- **Data**: yfinance, pandas

## 🔗 Connect to Existing Backend

Your Python Streamlit app runs on `http://localhost:8501` or `https://stockiq.mooo.com`

We'll create a FastAPI backend that:
1. Shares the same SQLite database (`users.db`)
2. Reuses your existing analysis code
3. Exposes REST API endpoints
4. Runs on port 8000

## 📝 Important Files to Reference

From your PC project folder (`C:\Users\pc\project\stockmarketanalyzer\`):
- `database_manager.py` - Database operations
- `analyzer.py` - Stock analysis engine
- `recommendation_engine.py` - Recommendation logic
- `users.db` - User database (will be shared)

## 🎨 Design Reference

Colors:
- Primary: `#667eea`
- Secondary: `#764ba2`
- Success: `#10b981`
- Danger: `#ef4444`

## 💡 Tips

1. **Development**: Use Expo Go app on your phone for testing
2. **Hot Reload**: Changes appear instantly without rebuild
3. **Debugging**: Use React Native Debugger
4. **API Testing**: Use Postman or Thunder Client

## 🆘 Troubleshooting

**Port in use?**
```bash
npx expo start --tunnel
```

**Can't connect to API?**
Make sure FastAPI backend is running on http://localhost:8000

**App crashes?**
```bash
npm start --clear
```

## 📚 Documentation

- [Expo Docs](https://docs.expo.dev/)
- [React Native Docs](https://reactnative.dev/)
- [FastAPI Docs](https://fastapi.tiangolo.com/)

---

**Ready to start coding!** 🚀

Next: Start a new Copilot chat and attach:
1. This file (SETUP.md)
2. MOBILE_APP_CONTEXT.md
3. Say: "Let's build the FastAPI backend first"
