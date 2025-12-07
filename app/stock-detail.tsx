import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fetchStockData, fetchHistoricalData } from '../services/yahooFinance';
import { LineChart } from 'react-native-chart-kit';

type TimeRange = '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y';

export default function StockDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { symbol, companyName } = params;

  const [loading, setLoading] = useState(true);
  const [stockData, setStockData] = useState<any>(null);
  const [historicalData, setHistoricalData] = useState<any>(null);
  const [selectedRange, setSelectedRange] = useState<TimeRange>('1mo');
  const [technicals, setTechnicals] = useState<any>(null);

  useEffect(() => {
    loadStockData();
  }, [symbol, selectedRange]);

  const loadStockData = async () => {
    try {
      setLoading(true);
      
      // Fetch current stock data
      const data = await fetchStockData(symbol as string);
      setStockData(data);

      // Fetch historical data
      const history = await fetchHistoricalData(symbol as string, selectedRange);
      if (history) {
        setHistoricalData(history);
        calculateTechnicals(history.prices);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error loading stock detail:', error);
      setLoading(false);
    }
  };

  const calculateTechnicals = (prices: number[]) => {
    if (prices.length < 14) return;

    // Calculate Simple Moving Average (SMA)
    const sma20 = calculateSMA(prices, 20);
    const sma50 = calculateSMA(prices, 50);

    // Calculate RSI
    const rsi = calculateRSI(prices, 14);

    // Calculate MACD
    const macd = calculateMACD(prices);

    setTechnicals({
      sma20,
      sma50,
      rsi,
      macd,
    });
  };

  const calculateSMA = (data: number[], period: number): number | null => {
    if (data.length < period) return null;
    const slice = data.slice(-period);
    return slice.reduce((sum, val) => sum + val, 0) / period;
  };

  const calculateRSI = (data: number[], period: number): number | null => {
    if (data.length < period + 1) return null;

    let gains = 0;
    let losses = 0;

    // Calculate initial average gain and loss
    for (let i = 1; i <= period; i++) {
      const change = data[data.length - period + i - 1] - data[data.length - period + i - 2];
      if (change > 0) gains += change;
      else losses += Math.abs(change);
    }

    const avgGain = gains / period;
    const avgLoss = losses / period;

    if (avgLoss === 0) return 100;

    const rs = avgGain / avgLoss;
    const rsi = 100 - 100 / (1 + rs);

    return rsi;
  };

  const calculateMACD = (data: number[]) => {
    if (data.length < 26) return null;

    const ema12 = calculateEMA(data, 12);
    const ema26 = calculateEMA(data, 26);

    if (!ema12 || !ema26) return null;

    const macdLine = ema12 - ema26;
    return { macdLine, ema12, ema26 };
  };

  const calculateEMA = (data: number[], period: number): number | null => {
    if (data.length < period) return null;

    const multiplier = 2 / (period + 1);
    let ema = data.slice(0, period).reduce((sum, val) => sum + val, 0) / period;

    for (let i = period; i < data.length; i++) {
      ema = (data[i] - ema) * multiplier + ema;
    }

    return ema;
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading stock data...</Text>
      </View>
    );
  }

  if (!stockData) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Failed to load stock data</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadStockData}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isPositive = stockData.change >= 0;

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.symbol}>{symbol}</Text>
          <Text style={styles.companyName}>{companyName}</Text>
        </View>
      </View>

      {/* Price Info */}
      <View style={styles.priceCard}>
        <Text style={styles.currentPrice}>₹{stockData.price.toFixed(2)}</Text>
        <View style={styles.changeContainer}>
          <Text style={[styles.changeText, isPositive ? styles.positive : styles.negative]}>
            {isPositive ? '+' : ''}₹{Math.abs(stockData.change).toFixed(2)}
          </Text>
          <Text style={[styles.changePercent, isPositive ? styles.positive : styles.negative]}>
            ({isPositive ? '+' : ''}{stockData.changePercent.toFixed(2)}%)
          </Text>
        </View>
        <Text style={styles.timestamp}>Last Updated: {new Date().toLocaleTimeString()}</Text>
      </View>

      {/* Time Range Selector */}
      <View style={styles.rangeSelector}>
        {(['1d', '5d', '1mo', '3mo', '6mo', '1y'] as TimeRange[]).map((range) => (
          <TouchableOpacity
            key={range}
            style={[styles.rangeButton, selectedRange === range && styles.rangeButtonActive]}
            onPress={() => setSelectedRange(range)}
          >
            <Text style={[styles.rangeText, selectedRange === range && styles.rangeTextActive]}>
              {range.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Chart */}
      {historicalData && historicalData.prices.length > 0 && (
        <View style={styles.chartContainer}>
          <LineChart
            data={{
              labels: [],
              datasets: [
                {
                  data: historicalData.prices,
                },
              ],
            }}
            width={Dimensions.get('window').width - 32}
            height={220}
            chartConfig={{
              backgroundColor: '#ffffff',
              backgroundGradientFrom: '#ffffff',
              backgroundGradientTo: '#ffffff',
              decimalPlaces: 2,
              color: (opacity = 1) => isPositive ? `rgba(16, 185, 129, ${opacity})` : `rgba(239, 68, 68, ${opacity})`,
              labelColor: (opacity = 1) => `rgba(102, 102, 102, ${opacity})`,
              style: {
                borderRadius: 16,
              },
              propsForDots: {
                r: '0',
              },
            }}
            bezier
            style={styles.chart}
            withDots={false}
            withInnerLines={false}
            withOuterLines={true}
            withVerticalLines={false}
            withHorizontalLines={true}
          />
        </View>
      )}

      {/* Stock Info Grid */}
      <View style={styles.infoGrid}>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Open</Text>
          <Text style={styles.infoValue}>₹{stockData.open?.toFixed(2) || '—'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>High</Text>
          <Text style={styles.infoValue}>₹{stockData.dayHigh?.toFixed(2) || '—'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Low</Text>
          <Text style={styles.infoValue}>₹{stockData.dayLow?.toFixed(2) || '—'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Prev Close</Text>
          <Text style={styles.infoValue}>₹{stockData.previousClose?.toFixed(2) || '—'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Volume</Text>
          <Text style={styles.infoValue}>{stockData.volume ? (stockData.volume / 1000000).toFixed(2) + 'M' : '—'}</Text>
        </View>
      </View>

      {/* Technical Indicators */}
      {technicals && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Technical Indicators</Text>

          <View style={styles.technicalCard}>
            <View style={styles.technicalHeader}>
              <Text style={styles.technicalName}>RSI (14)</Text>
              <Text style={[styles.technicalValue, getRSIColor(technicals.rsi)]}>
                {technicals.rsi.toFixed(2)}
              </Text>
            </View>
            <View style={styles.rsiBar}>
              <View style={[styles.rsiIndicator, { left: `${technicals.rsi}%` }]} />
            </View>
            <View style={styles.rsiLabels}>
              <Text style={styles.rsiLabel}>Oversold</Text>
              <Text style={styles.rsiLabel}>Neutral</Text>
              <Text style={styles.rsiLabel}>Overbought</Text>
            </View>
            <Text style={styles.technicalDescription}>
              {technicals.rsi < 30 ? '🔵 Oversold - Potential Buy Signal' : 
               technicals.rsi > 70 ? '🔴 Overbought - Potential Sell Signal' : 
               '⚪ Neutral - No Clear Signal'}
            </Text>
          </View>

          {technicals.sma20 && (
            <View style={styles.technicalCard}>
              <View style={styles.technicalHeader}>
                <Text style={styles.technicalName}>SMA (20)</Text>
                <Text style={styles.technicalValue}>₹{technicals.sma20.toFixed(2)}</Text>
              </View>
              <Text style={styles.technicalDescription}>
                Price is {stockData.price > technicals.sma20 ? 'above' : 'below'} 20-day average
                {stockData.price > technicals.sma20 ? ' 📈 Bullish' : ' 📉 Bearish'}
              </Text>
            </View>
          )}

          {technicals.sma50 && (
            <View style={styles.technicalCard}>
              <View style={styles.technicalHeader}>
                <Text style={styles.technicalName}>SMA (50)</Text>
                <Text style={styles.technicalValue}>₹{technicals.sma50.toFixed(2)}</Text>
              </View>
              <Text style={styles.technicalDescription}>
                Price is {stockData.price > technicals.sma50 ? 'above' : 'below'} 50-day average
                {stockData.price > technicals.sma50 ? ' 📈 Bullish' : ' 📉 Bearish'}
              </Text>
            </View>
          )}

          {technicals.macd && (
            <View style={styles.technicalCard}>
              <View style={styles.technicalHeader}>
                <Text style={styles.technicalName}>MACD</Text>
                <Text style={[styles.technicalValue, technicals.macd.macdLine >= 0 ? styles.positive : styles.negative]}>
                  {technicals.macd.macdLine.toFixed(2)}
                </Text>
              </View>
              <Text style={styles.technicalDescription}>
                {technicals.macd.macdLine > 0 ? '📈 Bullish Momentum' : '📉 Bearish Momentum'}
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const getRSIColor = (rsi: number): any => {
  if (rsi < 30) return styles.positive;
  if (rsi > 70) return styles.negative;
  return { color: '#666' };
};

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
  errorText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 60,
    backgroundColor: 'white',
  },
  backButton: {
    marginRight: 16,
  },
  headerInfo: {
    flex: 1,
  },
  symbol: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  companyName: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  priceCard: {
    backgroundColor: 'white',
    padding: 24,
    alignItems: 'center',
  },
  currentPrice: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#333',
  },
  changeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  changeText: {
    fontSize: 20,
    fontWeight: '600',
    marginRight: 8,
  },
  changePercent: {
    fontSize: 18,
  },
  positive: {
    color: '#10b981',
  },
  negative: {
    color: '#ef4444',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginTop: 12,
  },
  rangeSelector: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: 12,
    marginTop: 8,
    justifyContent: 'space-between',
  },
  rangeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  rangeButtonActive: {
    backgroundColor: '#667eea',
  },
  rangeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  rangeTextActive: {
    color: 'white',
  },
  chartContainer: {
    backgroundColor: 'white',
    padding: 16,
    marginTop: 8,
  },
  chart: {
    borderRadius: 16,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: 'white',
    padding: 12,
    marginTop: 8,
  },
  infoItem: {
    width: '33.33%',
    padding: 12,
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  section: {
    marginTop: 8,
    backgroundColor: 'white',
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  technicalCard: {
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  technicalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  technicalName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  technicalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  technicalDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  rsiBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    marginTop: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  rsiIndicator: {
    position: 'absolute',
    top: 0,
    width: 4,
    height: 8,
    backgroundColor: '#667eea',
  },
  rsiLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  rsiLabel: {
    fontSize: 10,
    color: '#999',
  },
});
