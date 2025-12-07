import { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fetchMultipleStocks } from '../../services/yahooFinance';
import type { HomeStackParamList } from '../navigation/HomeStack';

type Props = NativeStackScreenProps<HomeStackParamList, 'HomeMain'>;

const REFRESH_COOLDOWN = 5000; // 5 seconds

// Top stocks to display
const TOP_STOCKS = [
  'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS',
  'HINDUNILVR.NS', 'ITC.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'KOTAKBANK.NS'
];

// Top ETFs
const TOP_ETFS = [
  'NIFTYBEES.NS', 'JUNIORBEES.NS', 'BANKBEES.NS', 'GOLDBEES.NS',
  'ITETF.NS', 'LIQUIDBEES.NS'
];

// Hot stocks (volatile/trending)
const HOT_STOCKS = [
  'PAYTM.NS', 'NYKAA.NS', 'POLICYBZR.NS',
  'ADANIGREEN.NS', 'IRCTC.NS'
];

interface MarketStock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

export default function HomeScreen({ navigation }: Props) {
  const [topStocks, setTopStocks] = useState<MarketStock[]>([]);
  const [topETFs, setTopETFs] = useState<MarketStock[]>([]);
  const [hotStocks, setHotStocks] = useState<MarketStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const lastRefreshTime = useRef<number>(0);

  useEffect(() => {
    loadMarketData();
  }, []);

  const loadMarketData = async () => {
    try {
      setLoading(true);
      setErrorMessage('');
      setRateLimited(false);

      // Fetch top stocks
      console.log('📊 Fetching top stocks...');
      const stocksData = await fetchMultipleStocks(TOP_STOCKS);
      const enrichedStocks: MarketStock[] = stocksData.map((data, i) => ({
        symbol: TOP_STOCKS[i],
        name: TOP_STOCKS[i].replace('.NS', ''),
        price: data?.price || 0,
        change: data?.change || 0,
        changePercent: data?.changePercent || 0,
      })).filter(s => s.price > 0);
      setTopStocks(enrichedStocks);

      // Fetch ETFs
      console.log('📊 Fetching ETFs...');
      const etfsData = await fetchMultipleStocks(TOP_ETFS);
      const enrichedETFs: MarketStock[] = etfsData.map((data, i) => ({
        symbol: TOP_ETFS[i],
        name: TOP_ETFS[i].replace('.NS', ''),
        price: data?.price || 0,
        change: data?.change || 0,
        changePercent: data?.changePercent || 0,
      })).filter(s => s.price > 0);
      setTopETFs(enrichedETFs);

      // Fetch hot stocks
      console.log('📊 Fetching hot stocks...');
      const hotData = await fetchMultipleStocks(HOT_STOCKS);
      const enrichedHot: MarketStock[] = hotData.map((data, i) => ({
        symbol: HOT_STOCKS[i],
        name: HOT_STOCKS[i].replace('.NS', ''),
        price: data?.price || 0,
        change: data?.change || 0,
        changePercent: data?.changePercent || 0,
      })).filter(s => s.price > 0);
      setHotStocks(enrichedHot);

      setLoading(false);
    } catch (error: any) {
      console.error('Error loading market data:', error);
      if (error.message?.includes('Too frequent') || error.message?.includes('Rate limit')) {
        setRateLimited(true);
        setErrorMessage('Too many requests. Please wait 2 seconds...');
        setTimeout(() => {
          setRateLimited(false);
          setErrorMessage('');
        }, 2000);
      } else {
        setErrorMessage('Request failed. Please wait...');
      }
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    if (rateLimited) return;
    
    const now = Date.now();
    const timeSinceLastRefresh = now - lastRefreshTime.current;

    if (timeSinceLastRefresh < REFRESH_COOLDOWN) {
      const waitTime = Math.ceil((REFRESH_COOLDOWN - timeSinceLastRefresh) / 1000);
      Alert.alert(
        'Please Wait',
        `You can refresh again in ${waitTime} second${waitTime > 1 ? 's' : ''}`,
        [{ text: 'OK' }]
      );
      return;
    }

    lastRefreshTime.current = now;
    setRefreshing(true);
    try {
      await loadMarketData();
    } catch (error: any) {
      if (error.message?.includes('Rate limit')) {
        Alert.alert('Rate Limit Reached', error.message, [{ text: 'OK' }]);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const renderStockCard = (stock: MarketStock) => {
    const isPositive = stock.changePercent >= 0;
    
    return (
      <TouchableOpacity
        key={stock.symbol}
        style={styles.stockCard}
        onPress={() => navigation.navigate('StockDetail', {
          symbol: stock.symbol,
          companyName: stock.name,
        })}
      >
        <View style={styles.stockInfo}>
          <Text style={styles.stockSymbol}>{stock.symbol.replace('.NS', '')}</Text>
          <Text style={styles.stockPrice}>₹{stock.price.toFixed(2)}</Text>
        </View>
        <View style={styles.stockChange}>
          <Text style={[styles.changeText, isPositive ? styles.positive : styles.negative]}>
            {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
          </Text>
          <Ionicons 
            name={isPositive ? 'trending-up' : 'trending-down'} 
            size={20} 
            color={isPositive ? '#10b981' : '#ef4444'} 
          />
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading market data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="auto" />
      
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Market Overview</Text>
          <Text style={styles.headerSubtitle}>Top performing stocks & ETFs</Text>
        </View>

        {/* Error Message */}
        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons name="warning" size={20} color="#ef4444" />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.actionButton, rateLimited && styles.disabledButton]}
            onPress={() => !rateLimited && navigation.navigate('Portfolio')}
            disabled={rateLimited}
          >
            <Ionicons name="analytics" size={24} color={rateLimited ? "#9ca3af" : "#667eea"} />
            <Text style={[styles.actionText, rateLimited && styles.disabledText]}>Portfolio</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.actionButton, rateLimited && styles.disabledButton]}
            onPress={() => !rateLimited && navigation.navigate('InvestmentPlanner')}
            disabled={rateLimited}
          >
            <Ionicons name="calculator" size={24} color={rateLimited ? "#9ca3af" : "#10b981"} />
            <Text style={[styles.actionText, rateLimited && styles.disabledText]}>Planner</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, rateLimited && styles.disabledButton]}
            onPress={() => !rateLimited && navigation.getParent()?.navigate('Market')}
            disabled={rateLimited}
          >
            <Ionicons name="search" size={24} color={rateLimited ? "#9ca3af" : "#f59e0b"} />
            <Text style={[styles.actionText, rateLimited && styles.disabledText]}>Explore</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, rateLimited && styles.disabledButton]}
            onPress={() => !rateLimited && navigation.getParent()?.navigate('Watchlist')}
            disabled={rateLimited}
          >
            <Ionicons name="eye" size={24} color={rateLimited ? "#9ca3af" : "#8b5cf6"} />
            <Text style={[styles.actionText, rateLimited && styles.disabledText]}>Watchlist</Text>
          </TouchableOpacity>
        </View>

        {/* Top Stocks */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🔥 Top Stocks</Text>
            <Text style={styles.sectionSubtitle}>Most traded blue chips</Text>
          </View>
          <View style={styles.stockList}>
            {topStocks.map(renderStockCard)}
          </View>
        </View>

        {/* Top ETFs */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>💼 Best ETFs</Text>
            <Text style={styles.sectionSubtitle}>Low-cost diversification</Text>
          </View>
          <View style={styles.stockList}>
            {topETFs.map(renderStockCard)}
          </View>
        </View>

        {/* Hot Stocks */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>⚡ Trending Now</Text>
            <Text style={styles.sectionSubtitle}>High momentum stocks</Text>
          </View>
          <View style={styles.stockList}>
            {hotStocks.map(renderStockCard)}
          </View>
        </View>

        {/* Market Tips */}
        <View style={styles.tipsSection}>
          <View style={styles.tipCard}>
            <Ionicons name="bulb" size={32} color="#f59e0b" />
            <Text style={styles.tipTitle}>Investment Tip</Text>
            <Text style={styles.tipText}>
              ETFs offer instant diversification across sectors. Start with Nifty BeES for broad market exposure.
            </Text>
          </View>

          <View style={styles.tipCard}>
            <Ionicons name="shield-checkmark" size={32} color="#10b981" />
            <Text style={styles.tipTitle}>Risk Management</Text>
            <Text style={styles.tipText}>
              Never invest more than 5-10% of your portfolio in a single stock. Diversify across sectors.
            </Text>
          </View>

          <View style={styles.tipCard}>
            <Ionicons name="trending-up" size={32} color="#667eea" />
            <Text style={styles.tipTitle}>Long-term Focus</Text>
            <Text style={styles.tipText}>
              Best returns come from holding quality stocks for 5+ years. Avoid panic selling during market dips.
            </Text>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#667eea',
    padding: 24,
    paddingTop: 60,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#e0e7ff',
    marginTop: 4,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#fff',
    padding: 16,
    marginTop: -20,
    marginHorizontal: 16,
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  actionButton: {
    alignItems: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  stockList: {
    gap: 12,
  },
  stockCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  stockInfo: {
    flex: 1,
  },
  stockSymbol: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  stockPrice: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  stockChange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  changeText: {
    fontSize: 16,
    fontWeight: '600',
  },
  positive: {
    color: '#10b981',
  },
  negative: {
    color: '#ef4444',
  },
  tipsSection: {
    marginTop: 24,
    paddingHorizontal: 16,
    gap: 16,
  },
  tipCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  tipDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fee2e2',
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 8,
    gap: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '500',
  },
  disabledButton: {
    opacity: 0.5,
  },
  disabledText: {
    color: '#9ca3af',
  },
  tipText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});
