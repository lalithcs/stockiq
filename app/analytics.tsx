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
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getPortfolio } from '../services/database';
import { fetchMultipleStocks } from '../services/yahooFinance';
import { PieChart, LineChart } from 'react-native-chart-kit';

interface SectorAllocation {
  sector: string;
  value: number;
  percentage: number;
  color: string;
  stocks: number;
}

export default function AnalyticsScreen() {
  const [loading, setLoading] = useState(true);
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [sectorData, setSectorData] = useState<SectorAllocation[]>([]);
  const [totalValue, setTotalValue] = useState(0);
  const [totalInvested, setTotalInvested] = useState(0);
  const [totalGain, setTotalGain] = useState(0);

  useFocusEffect(
    React.useCallback(() => {
      loadAnalytics();
    }, [])
  );

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const holdings = getPortfolio() as any[];

      if (holdings.length === 0) {
        setPortfolio([]);
        setLoading(false);
        return;
      }

      // Fetch current prices
      const symbols = holdings.map((h) => h.symbol);
      const prices = await fetchMultipleStocks(symbols);

      // Calculate values and enrich holdings
      const enrichedHoldings = holdings.map((holding) => {
        const priceData = prices.find((p) => p.symbol === holding.symbol);
        const currentPrice = priceData?.price || 0;
        const currentValue = holding.quantity * currentPrice;
        const investedValue = holding.quantity * holding.buy_price;

        return {
          ...holding,
          currentPrice,
          currentValue,
          investedValue,
          gain: currentValue - investedValue,
          gainPercent: ((currentValue - investedValue) / investedValue) * 100,
        };
      });

      setPortfolio(enrichedHoldings);

      // Calculate totals
      const total = enrichedHoldings.reduce((sum, h) => sum + h.currentValue, 0);
      const invested = enrichedHoldings.reduce((sum, h) => sum + h.investedValue, 0);
      setTotalValue(total);
      setTotalInvested(invested);
      setTotalGain(total - invested);

      // Calculate sector allocation
      const sectorMap = new Map<string, { value: number; stocks: number }>();
      enrichedHoldings.forEach((holding) => {
        const sector = holding.sector || 'Other';
        const existing = sectorMap.get(sector) || { value: 0, stocks: 0 };
        sectorMap.set(sector, {
          value: existing.value + holding.currentValue,
          stocks: existing.stocks + 1,
        });
      });

      const colors = [
        '#667eea', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
        '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1',
      ];

      const sectors: SectorAllocation[] = Array.from(sectorMap.entries())
        .map(([sector, data], index) => ({
          sector,
          value: data.value,
          percentage: (data.value / total) * 100,
          color: colors[index % colors.length],
          stocks: data.stocks,
        }))
        .sort((a, b) => b.value - a.value);

      setSectorData(sectors);
      setLoading(false);
    } catch (error) {
      console.error('Error loading analytics:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  if (portfolio.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Analytics</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyTitle}>No Data Yet</Text>
          <Text style={styles.emptyText}>
            Add stocks to your portfolio to see detailed analytics
          </Text>
        </View>
      </View>
    );
  }

  const chartData = sectorData.map((sector) => ({
    name: sector.sector.length > 12 ? sector.sector.substring(0, 12) + '...' : sector.sector,
    population: sector.value,
    color: sector.color,
    legendFontColor: '#666',
    legendFontSize: 12,
  }));

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Analytics</Text>
        <Text style={styles.headerSubtitle}>Portfolio Insights</Text>
      </View>

      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { flex: 1, marginRight: 8 }]}>
          <Text style={styles.summaryLabel}>Total Value</Text>
          <Text style={styles.summaryValue}>
            ₹{(totalValue / 1000).toFixed(1)}K
          </Text>
          <Text style={[styles.summaryChange, totalGain >= 0 ? styles.positive : styles.negative]}>
            {totalGain >= 0 ? '+' : ''}
            {((totalGain / totalInvested) * 100).toFixed(1)}%
          </Text>
        </View>
        <View style={[styles.summaryCard, { flex: 1, marginLeft: 8 }]}>
          <Text style={styles.summaryLabel}>Total Gain</Text>
          <Text style={[styles.summaryValue, totalGain >= 0 ? styles.positive : styles.negative]}>
            ₹{(Math.abs(totalGain) / 1000).toFixed(1)}K
          </Text>
          <Text style={styles.summarySubtext}>
            Invested: ₹{(totalInvested / 1000).toFixed(1)}K
          </Text>
        </View>
      </View>

      {/* Sector Allocation */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sector Allocation</Text>

        <View style={styles.chartContainer}>
          <PieChart
            data={chartData}
            width={Dimensions.get('window').width - 32}
            height={220}
            chartConfig={{
              color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
            }}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="15"
            absolute
          />
        </View>

        <View style={styles.sectorList}>
          {sectorData.map((sector, index) => (
            <View key={index} style={styles.sectorItem}>
              <View style={styles.sectorLeft}>
                <View style={[styles.sectorDot, { backgroundColor: sector.color }]} />
                <View>
                  <Text style={styles.sectorName}>{sector.sector}</Text>
                  <Text style={styles.sectorStocks}>{sector.stocks} stock{sector.stocks > 1 ? 's' : ''}</Text>
                </View>
              </View>
              <View style={styles.sectorRight}>
                <Text style={styles.sectorValue}>
                  ₹{(sector.value / 1000).toFixed(1)}K
                </Text>
                <Text style={styles.sectorPercent}>{sector.percentage.toFixed(1)}%</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Top Performers */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Top Performers</Text>
        {portfolio
          .sort((a, b) => b.gainPercent - a.gainPercent)
          .slice(0, 5)
          .map((stock, index) => (
            <View key={index} style={styles.performerItem}>
              <View style={styles.performerLeft}>
                <View style={styles.performerRank}>
                  <Text style={styles.performerRankText}>{index + 1}</Text>
                </View>
                <View>
                  <Text style={styles.performerSymbol}>{stock.symbol.replace('.NS', '')}</Text>
                  <Text style={styles.performerName}>{stock.company_name}</Text>
                </View>
              </View>
              <View style={styles.performerRight}>
                <Text style={styles.performerValue}>
                  ₹{(stock.currentValue / 1000).toFixed(1)}K
                </Text>
                <Text style={[styles.performerGain, stock.gainPercent >= 0 ? styles.positive : styles.negative]}>
                  {stock.gainPercent >= 0 ? '+' : ''}
                  {stock.gainPercent.toFixed(2)}%
                </Text>
              </View>
            </View>
          ))}
      </View>

      {/* Bottom Performers */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Bottom Performers</Text>
        {portfolio
          .sort((a, b) => a.gainPercent - b.gainPercent)
          .slice(0, 5)
          .map((stock, index) => (
            <View key={index} style={styles.performerItem}>
              <View style={styles.performerLeft}>
                <View style={[styles.performerRank, styles.performerRankRed]}>
                  <Text style={styles.performerRankText}>{index + 1}</Text>
                </View>
                <View>
                  <Text style={styles.performerSymbol}>{stock.symbol.replace('.NS', '')}</Text>
                  <Text style={styles.performerName}>{stock.company_name}</Text>
                </View>
              </View>
              <View style={styles.performerRight}>
                <Text style={styles.performerValue}>
                  ₹{(stock.currentValue / 1000).toFixed(1)}K
                </Text>
                <Text style={[styles.performerGain, stock.gainPercent >= 0 ? styles.positive : styles.negative]}>
                  {stock.gainPercent >= 0 ? '+' : ''}
                  {stock.gainPercent.toFixed(2)}%
                </Text>
              </View>
            </View>
          ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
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
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    padding: 16,
  },
  summaryCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  summaryChange: {
    fontSize: 14,
    fontWeight: '600',
  },
  summarySubtext: {
    fontSize: 12,
    color: '#999',
  },
  positive: {
    color: '#10b981',
  },
  negative: {
    color: '#ef4444',
  },
  section: {
    backgroundColor: 'white',
    marginTop: 8,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  chartContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  sectorList: {
    marginTop: 8,
  },
  sectorItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sectorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  sectorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  sectorStocks: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  sectorRight: {
    alignItems: 'flex-end',
  },
  sectorValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  sectorPercent: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  performerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  performerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  performerRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  performerRankRed: {
    backgroundColor: '#ef4444',
  },
  performerRankText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: 'white',
  },
  performerSymbol: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  performerName: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  performerRight: {
    alignItems: 'flex-end',
  },
  performerValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  performerGain: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
});
