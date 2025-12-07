// Quick script to check portfolio and stock database
// Run with: node scripts/checkPortfolio.js

const SQLite = require('better-sqlite3');
const path = require('path');

// Note: This path might need adjustment based on where Expo stores the database
// On Android emulator, it's typically in the app's private directory
// You'll need to use Expo's database inspector or check the actual database file

console.log('\n📊 PORTFOLIO CHECK\n');

// For development, you can check the local database if you're using Expo Go
// The actual database location varies by platform

console.log('To check your portfolio:');
console.log('1. Open the app on your device/emulator');
console.log('2. Check the Metro bundler console for these logs:');
console.log('   - 📦 Loaded X stocks into database');
console.log('   - 📊 Updated X portfolio stocks with sectors');
console.log('   - SYMBOL.NS: sector = "Sector Name"');
console.log('\n3. Or add this to your home screen useEffect:');
console.log(`
const checkData = () => {
  console.log('=== PORTFOLIO CHECK ===');
  const portfolio = getPortfolio();
  portfolio.forEach(stock => {
    console.log(\`\${stock.symbol}: sector = "\${stock.sector}"\`);
  });
  
  console.log('\\n=== STOCKS DATABASE CHECK ===');
  const stockInfo = getStockInfo(portfolio[0]?.symbol);
  console.log('First stock info:', stockInfo);
};
checkData();
`);

console.log('\n4. Or use the "Refresh Stock Sectors" button in Profile > Data Management');
console.log('   This will show an alert with the number of updated stocks.\n');
