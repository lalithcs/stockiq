import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchMultipleStocks } from '../../services/yahooFinance';
import { getAllSectors, getStocksBySector } from '../../services/stockDatabase';

interface IndexData {
  symbol: string;
  name: string;
  value: number;
  change: number;
  changePercent: number;
}

interface MarketStock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume?: number;
}

const INDICES = [
  { symbol: '^NSEI', name: 'NIFTY 50', shortName: 'NIFTY' },
  { symbol: '^BSESN', name: 'SENSEX', shortName: 'SENSEX' },
  { symbol: '^NSEBANK', name: 'NIFTY BANK', shortName: 'BANK' },
  { symbol: '^CNXIT', name: 'NIFTY IT', shortName: 'IT' },
  { symbol: '^CNXAUTO', name: 'NIFTY AUTO', shortName: 'AUTO' },
  { symbol: '^CNXPHARMA', name: 'NIFTY PHARMA', shortName: 'PHARMA' },
  { symbol: '^CNXFMCG', name: 'NIFTY FMCG', shortName: 'FMCG' },
  { symbol: '^CNXMETAL', name: 'NIFTY METAL', shortName: 'METAL' },
];

const TOP_STOCKS = [
  'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS',
  'HINDUNILVR.NS', 'ITC.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'KOTAKBANK.NS',
  'LT.NS', 'AXISBANK.NS', 'BAJFINANCE.NS', 'ASIANPAINT.NS', 'MARUTI.NS',
  'TITAN.NS', 'WIPRO.NS', 'ULTRACEMCO.NS', 'SUNPHARMA.NS', 'NESTLEIND.NS',
];

const REFRESH_COOLDOWN = 3000; // 3 seconds

export default function MarketScreen() {
  const [indices, setIndices] = useState<IndexData[]>([]);
  const [topGainers, setTopGainers] = useState<MarketStock[]>([]);
  const [topLosers, setTopLosers] = useState<MarketStock[]>([]);
  const [mostActive, setMostActive] = useState<MarketStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const lastRefreshTime = useRef<number>(0);
  const [selectedTab, setSelectedTab] = useState<'gainers' | 'losers' | 'active' | 'sectors'>('gainers');
  const [sectors, setSectors] = useState<string[]>([]);
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [sectorStocks, setSectorStocks] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadMarketData();
    loadSectors();
  }, []);

  const loadSectors = () => {
    try {
      const allSectors = getAllSectors();
      console.log('📊 Loaded sectors:', allSectors);
      setSectors(allSectors);
    } catch (error) {
      console.error('Error loading sectors:', error);
    }
  };

  const loadSectorStocks = (sector: string) => {
    try {
      const stocks = getStocksBySector(sector);
      console.log(`📦 Loaded ${stocks.length} stocks for sector: ${sector}`);
      setSectorStocks(stocks);
      setSelectedSector(sector);
    } catch (error) {
      console.error('Error loading sector stocks:', error);
    }
  };

  const loadMarketData = async () => {
    try {
      setLoading(true);

      // Fetch indices data
      const indicesData = await fetchMultipleStocks(INDICES.map(i => i.symbol));
      const enrichedIndices: IndexData[] = INDICES.map((index, i) => {
        const data = indicesData[i];
        return {
          symbol: index.symbol,
          name: index.name,
          value: data?.price || 0,
          change: data?.change || 0,
          changePercent: data?.changePercent || 0,
        };
      });
      setIndices(enrichedIndices);

      // Fetch top stocks data
      const stocksData = await fetchMultipleStocks(TOP_STOCKS);
      const enrichedStocks: MarketStock[] = TOP_STOCKS.map((symbol, i) => {
        const data = stocksData[i];
        return {
          symbol: symbol.replace('.NS', ''),
          name: symbol.replace('.NS', ''),
          price: data?.price || 0,
          change: data?.change || 0,
          changePercent: data?.changePercent || 0,
          volume: data?.volume || 0,
        };
      }).filter(s => s.price > 0);

      // Sort by change percent for gainers/losers
      const sorted = [...enrichedStocks].sort((a, b) => b.changePercent - a.changePercent);
      setTopGainers(sorted.slice(0, 10));
      setTopLosers(sorted.slice(-10).reverse());

      // Sort by volume for most active
      const byVolume = [...enrichedStocks].sort((a, b) => (b.volume || 0) - (a.volume || 0));
      setMostActive(byVolume.slice(0, 10));

      setLoading(false);
    } catch (error) {
      console.error('Error loading market data:', error);
      setLoading(false);
    }
  };

  const onRefresh = async () => {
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

  const getMarketMood = () => {
    const gainersCount = topGainers.filter(s => s.changePercent > 0).length;
    const losersCount = topLosers.filter(s => s.changePercent < 0).length;
    
    if (gainersCount > losersCount * 1.5) {
      return { mood: 'Bullish', icon: '📈', color: '#10b981' };
    } else if (losersCount > gainersCount * 1.5) {
      return { mood: 'Bearish', icon: '📉', color: '#ef4444' };
    }
    return { mood: 'Neutral', icon: '➡️', color: '#667eea' };
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading market data...</Text>
      </View>
    );
  }

  const marketMood = getMarketMood();
  const currentStocks = selectedTab === 'gainers' ? topGainers : 
                       selectedTab === 'losers' ? topLosers : mostActive;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Market Overview</Text>
        <View style={[styles.moodBadge, { backgroundColor: marketMood.color + '20' }]}>
          <Text style={styles.moodIcon}>{marketMood.icon}</Text>
          <Text style={[styles.moodText, { color: marketMood.color }]}>
            {marketMood.mood}
          </Text>
        </View>
      </View>

      {/* Indices Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Market Indices</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {indices.map((index) => (
            <View key={index.symbol} style={styles.indexCard}>
              <Text style={styles.indexName}>{index.name}</Text>
              <Text style={styles.indexValue}>
                {index.value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </Text>
              <View style={styles.indexChange}>
                <Ionicons
                  name={index.change >= 0 ? 'arrow-up' : 'arrow-down'}
                  size={14}
                  color={index.change >= 0 ? '#10b981' : '#ef4444'}
                />
                <Text style={[styles.indexChangeText, {
                  color: index.change >= 0 ? '#10b981' : '#ef4444'
                }]}>
                  {Math.abs(index.changePercent).toFixed(2)}%
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Tabs Section */}
      <View style={styles.section}>
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'gainers' && styles.activeTab]}
            onPress={() => setSelectedTab('gainers')}
          >
            <Text style={[styles.tabText, selectedTab === 'gainers' && styles.activeTabText]}>
              Gainers
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'losers' && styles.activeTab]}
            onPress={() => setSelectedTab('losers')}
          >
            <Text style={[styles.tabText, selectedTab === 'losers' && styles.activeTabText]}>
              Losers
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'active' && styles.activeTab]}
            onPress={() => setSelectedTab('active')}
          >
            <Text style={[styles.tabText, selectedTab === 'active' && styles.activeTabText]}>
              Active
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'sectors' && styles.activeTab]}
            onPress={() => {
              setSelectedTab('sectors');
              setSelectedSector(null);
            }}
          >
            <Text style={[styles.tabText, selectedTab === 'sectors' && styles.activeTabText]}>
              Sectors
            </Text>
          </TouchableOpacity>
        </View>

        {/* Sectors View */}
        {selectedTab === 'sectors' && !selectedSector && (
          <View style={styles.sectorsGrid}>
            {sectors.map((sector) => (
              <TouchableOpacity
                key={sector}
                style={styles.sectorCard}
                onPress={() => loadSectorStocks(sector)}
              >
                <Text style={styles.sectorIcon}>📊</Text>
                <Text style={styles.sectorName}>{sector}</Text>
                <Text style={styles.sectorCount}>
                  {getStocksBySector(sector).length} stocks
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Sector Stocks View */}
        {selectedTab === 'sectors' && selectedSector && (
          <View>
            <View style={styles.sectorHeader}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => setSelectedSector(null)}
              >
                <Ionicons name="arrow-back" size={24} color="#667eea" />
              </TouchableOpacity>
              <Text style={styles.sectorTitle}>{selectedSector}</Text>
              <Text style={styles.sectorStockCount}>
                {sectorStocks.length} stocks
              </Text>
            </View>
            
            <TextInput
              style={styles.searchInput}
              placeholder="Search stocks..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            {sectorStocks
              .filter(stock => 
                searchQuery === '' || 
                stock.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                stock.symbol.toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map((stock) => (
                <View key={stock.symbol} style={styles.stockListItem}>
                  <View style={styles.stockInfo}>
                    <Text style={styles.stockSymbol}>{stock.symbol}</Text>
                    <Text style={styles.stockName}>{stock.name}</Text>
                    {stock.industry && (
                      <Text style={styles.stockIndustry}>{stock.industry}</Text>
                    )}
                  </View>
                  <View style={styles.stockExchange}>
                    <Text style={styles.exchangeBadge}>{stock.exchange}</Text>
                  </View>
                </View>
              ))}
          </View>
        )}

        {/* Stocks List (Gainers/Losers/Active) */}
        {selectedTab !== 'sectors' && currentStocks.map((stock, index) => (
          <View key={stock.symbol} style={styles.stockItem}>
            <View style={styles.stockRank}>
              <Text style={styles.rankText}>{index + 1}</Text>
            </View>
            <View style={styles.stockInfo}>
              <Text style={styles.stockSymbol}>{stock.symbol}</Text>
              <Text style={styles.stockPrice}>₹{stock.price.toFixed(2)}</Text>
            </View>
            <View style={styles.stockChange}>
              <Text style={[styles.changePercent, {
                color: stock.changePercent >= 0 ? '#10b981' : '#ef4444'
              }]}>
                {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
              </Text>
              {selectedTab === 'active' && stock.volume && (
                <Text style={styles.volumeText}>
                  Vol: {(stock.volume / 1000000).toFixed(1)}M
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  loadingText: { marginTop: 16, fontSize: 16, color: '#666' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#333' },
  moodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  moodIcon: { fontSize: 16 },
  moodText: { fontSize: 14, fontWeight: '600' },
  section: { backgroundColor: '#fff', marginTop: 8, padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 16 },
  indexCard: {
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    marginRight: 12,
    minWidth: 140,
  },
  indexName: { fontSize: 12, color: '#666', marginBottom: 8 },
  indexValue: { fontSize: 20, fontWeight: 'bold', color: '#333', marginBottom: 4 },
  indexChange: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  indexChangeText: { fontSize: 14, fontWeight: '600' },
  tabContainer: { flexDirection: 'row', marginBottom: 16, backgroundColor: '#f5f5f5', borderRadius: 8, padding: 4 },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
  activeTab: { backgroundColor: '#667eea' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#666' },
  activeTabText: { color: '#fff' },
  stockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  stockRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: { fontSize: 14, fontWeight: 'bold', color: '#667eea' },
  stockInfo: { flex: 1 },
  stockSymbol: { fontSize: 15, fontWeight: '600', color: '#333' },
  stockPrice: { fontSize: 13, color: '#666', marginTop: 2 },
  stockChange: { alignItems: 'flex-end' },
  changePercent: { fontSize: 15, fontWeight: '600' },
  volumeText: { fontSize: 11, color: '#999', marginTop: 2 },
  sectorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  sectorCard: {
    width: '47%',
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  sectorIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  sectorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
  },
  sectorCount: {
    fontSize: 12,
    color: '#666',
  },
  sectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  backButton: {
    padding: 4,
  },
  sectorTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  sectorStockCount: {
    fontSize: 14,
    color: '#666',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 14,
  },
  stockListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  stockName: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  stockIndustry: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  stockExchange: {
    marginLeft: 'auto',
  },
  exchangeBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#667eea',
    backgroundColor: '#667eea20',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
});
