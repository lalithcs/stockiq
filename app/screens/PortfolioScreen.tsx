import { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { initDatabase, getPortfolio, updatePortfolioStock, deleteFromPortfolio } from '../../services/database';
import { fetchMultipleStocks } from '../../services/yahooFinance';
import { PortfolioHolding } from '../../types';
import AddStockModal from '../../components/AddStockModal';
import EditHoldingModal from '../../components/EditHoldingModal';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { updatePortfolioSectors } from '../../services/stockDatabase';

type Props = NativeStackScreenProps<HomeStackParamList, 'Portfolio'>;

const REFRESH_COOLDOWN = 3000; // 3 seconds between refreshes

export default function PortfolioScreen({ navigation }: Props) {
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalValue, setTotalValue] = useState(0);
  const [totalGain, setTotalGain] = useState(0);
  const [totalInvested, setTotalInvested] = useState(0);
  const [dayGain, setDayGain] = useState(0);
  const [bestPerformer, setBestPerformer] = useState<any>(null);
  const [worstPerformer, setWorstPerformer] = useState<any>(null);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedHolding, setSelectedHolding] = useState<any>(null);
  const lastRefreshTime = useRef<number>(0);

  console.log('🏠 HomeScreen rendered, addModalVisible:', addModalVisible);

  useEffect(() => {
    // Initialize database on first load
    initDatabase();
    loadPortfolio();
  }, []);

  const loadPortfolio = async () => {
    try {
      setLoading(true);
      
      // Update sectors from stock database FIRST (fast, local operation)
      const updatedCount = updatePortfolioSectors();
      console.log(`📊 Updated ${updatedCount} portfolio stocks with sectors`);
      
      // NOW get the updated portfolio
      const holdings = getPortfolio() as any[];
      console.log(`📦 Loaded ${holdings.length} portfolio holdings`);
      console.log('=== PORTFOLIO DATA ===');
      
      if (holdings.length === 0) {
        setPortfolio([]);
        setLoading(false);
        console.log('⚠️ No holdings in portfolio');
        return;
      }

      // Log sectors - DETAILED
      holdings.forEach((h, idx) => {
        console.log(`${idx + 1}. ${h.symbol}`);
        console.log(`   Company: ${h.company_name}`);
        console.log(`   Sector: "${h.sector}" (${typeof h.sector})`);
        console.log(`   Quantity: ${h.quantity}, Buy Price: ${h.buy_price}`);
      });
      console.log('==================\n');

      // Fetch current prices
      const symbols = holdings.map(h => h.symbol);
      const prices = await fetchMultipleStocks(symbols);

      // Calculate values
      const enrichedHoldings = holdings.map(holding => {
        const priceData = prices.find(p => p.symbol === holding.symbol);
        const currentPrice = priceData?.price || 0;
        const currentValue = holding.quantity * currentPrice;
        const investedValue = holding.quantity * holding.buy_price;
        const gainLoss = currentValue - investedValue;
        const gainLossPercent = (gainLoss / investedValue) * 100;

        return {
          ...holding,
          currentPrice,
          currentValue,
          gainLoss,
          gainLossPercent,
        };
      });

      setPortfolio(enrichedHoldings);

      // Calculate totals
      const total = enrichedHoldings.reduce((sum, h) => sum + h.currentValue, 0);
      const invested = enrichedHoldings.reduce((sum, h) => sum + (h.quantity * h.buy_price), 0);
      setTotalValue(total);
      setTotalInvested(invested);
      setTotalGain(total - invested);

      // Find best and worst performers
      const sorted = [...enrichedHoldings].sort((a, b) => b.gainLossPercent - a.gainLossPercent);
      setBestPerformer(sorted[0]);
      setWorstPerformer(sorted[sorted.length - 1]);

      // Calculate day's gain (this would need historical data - placeholder for now)
      setDayGain(0);

      setLoading(false);
    } catch (error) {
      console.error('Error loading portfolio:', error);
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    const now = Date.now();
    const timeSinceLastRefresh = now - lastRefreshTime.current;

    // Check if cooldown is still active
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
      await loadPortfolio();
    } catch (error: any) {
      if (error.message?.includes('Rate limit')) {
        Alert.alert('Rate Limit Reached', error.message, [{ text: 'OK' }]);
      }
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading portfolio...</Text>
      </View>
    );
  }

  if (portfolio.length === 0) {
    return (
      <View style={styles.container}>
        <StatusBar style="auto" />
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyTitle}>No Stocks Yet</Text>
          <Text style={styles.emptyText}>Add your first stock to start tracking your portfolio!</Text>
          <TouchableOpacity style={styles.addButton} onPress={() => {
            console.log('🔵 Add Stock button pressed - Opening modal');
            setAddModalVisible(true);
          }}>
            <Text style={styles.addButtonText}>+ Add Stock</Text>
          </TouchableOpacity>
        </View>

        <AddStockModal
          visible={addModalVisible}
          onClose={() => {
            console.log('🔴 Modal closing');
            setAddModalVisible(false);
          }}
          onStockAdded={() => {
            console.log('✅ Stock added callback - Reloading portfolio');
            loadPortfolio();
          }}
        />

        <EditHoldingModal
          visible={editModalVisible}
          onClose={() => setEditModalVisible(false)}
          onSave={(quantity, buyPrice) => {
            if (selectedHolding) {
              updatePortfolioStock(selectedHolding.id, quantity, buyPrice);
              loadPortfolio();
            }
          }}
          onDelete={() => {
            if (selectedHolding) {
              deleteFromPortfolio(selectedHolding.id);
              loadPortfolio();
            }
          }}
          holding={selectedHolding}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="auto" />
      
      {/* Portfolio Summary */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Total Portfolio Value</Text>
        <Text style={styles.summaryValue}>₹{totalValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</Text>
        <View style={styles.gainContainer}>
          <Text style={[styles.gainText, totalGain >= 0 ? styles.gainPositive : styles.gainNegative]}>
            {totalGain >= 0 ? '+' : ''}₹{Math.abs(totalGain).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </Text>
          <Text style={[styles.gainPercent, totalGain >= 0 ? styles.gainPositive : styles.gainNegative]}>
            ({totalGain >= 0 ? '+' : ''}{((totalGain / totalInvested) * 100).toFixed(1)}%)
          </Text>
        </View>

        {/* Analytics Grid */}
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsItem}>
            <Text style={styles.analyticsLabel}>Invested</Text>
            <Text style={styles.analyticsValue}>₹{totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</Text>
          </View>
          <View style={styles.analyticsItem}>
            <Text style={styles.analyticsLabel}>Current</Text>
            <Text style={styles.analyticsValue}>₹{totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</Text>
          </View>
          <View style={styles.analyticsItem}>
            <Text style={styles.analyticsLabel}>Returns</Text>
            <Text style={[styles.analyticsValue, totalGain >= 0 ? styles.gainPositive : styles.gainNegative]}>
              {((totalGain / totalInvested) * 100).toFixed(1)}%
            </Text>
          </View>
        </View>

        {/* Best/Worst Performers */}
        {bestPerformer && worstPerformer && (
          <View style={styles.performersContainer}>
            <View style={styles.performerItem}>
              <Text style={styles.performerLabel}>🚀 Best</Text>
              <Text style={styles.performerSymbol}>{bestPerformer.symbol.replace('.NS', '')}</Text>
              <Text style={styles.gainPositive}>+{bestPerformer.gainLossPercent.toFixed(1)}%</Text>
            </View>
            <View style={styles.performerDivider} />
            <View style={styles.performerItem}>
              <Text style={styles.performerLabel}>📉 Worst</Text>
              <Text style={styles.performerSymbol}>{worstPerformer.symbol.replace('.NS', '')}</Text>
              <Text style={styles.gainNegative}>{worstPerformer.gainLossPercent.toFixed(1)}%</Text>
            </View>
          </View>
        )}

        {/* Advanced Analytics Button */}
        <TouchableOpacity 
          style={styles.analyticsButton}
          onPress={() => navigation.navigate('AdvancedAnalytics')}
        >
          <Ionicons name="analytics" size={20} color="#667eea" />
          <Text style={styles.analyticsButtonText}>View Advanced Analytics</Text>
          <Ionicons name="chevron-forward" size={20} color="#667eea" />
        </TouchableOpacity>
      </View>

      {/* Holdings List */}
      <ScrollView
        style={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.sectionTitle}>Holdings ({portfolio.length})</Text>
        {portfolio.map((stock) => (
          <View key={stock.id} style={styles.stockCard}>
            <TouchableOpacity 
              style={styles.stockCardContent}
              onPress={() => navigation.navigate('StockDetail', { 
                symbol: stock.symbol, 
                companyName: stock.company_name 
              })}
            >
              <View style={styles.stockHeader}>
                <View>
                  <Text style={styles.stockSymbol}>{stock.symbol}</Text>
                  <Text style={styles.stockName}>{stock.company_name}</Text>
                  {stock.sector && stock.sector !== 'Other' && (
                    <View style={styles.sectorBadge}>
                      <Text style={styles.sectorText}>{stock.sector}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.stockPriceContainer}>
                  <Text style={styles.stockPrice}>₹{stock.currentPrice?.toFixed(0) || '—'}</Text>
                  <Text style={[styles.stockChange, stock.gainLoss >= 0 ? styles.gainPositive : styles.gainNegative]}>
                    {stock.gainLoss >= 0 ? '+' : ''}₹{Math.abs(stock.gainLoss || 0).toFixed(0)}
                  </Text>
                </View>
              </View>
              <View style={styles.stockDetails}>
                <View style={styles.detailRow}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Quantity</Text>
                    <Text style={styles.detailValue}>{stock.quantity}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Avg Cost</Text>
                    <Text style={styles.detailValue}>₹{stock.buy_price}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Current Price</Text>
                    <Text style={styles.detailValue}>₹{stock.currentPrice?.toFixed(0) || '—'}</Text>
                  </View>
                </View>
                <View style={[styles.detailRow, { marginTop: 8 }]}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Invested</Text>
                    <Text style={styles.detailValue}>₹{(stock.quantity * stock.buy_price).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Current Value</Text>
                    <Text style={styles.detailValue}>₹{stock.currentValue?.toLocaleString('en-IN', { maximumFractionDigits: 0 }) || '—'}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Returns</Text>
                    <Text style={[styles.detailValue, stock.gainLossPercent >= 0 ? styles.gainPositive : styles.gainNegative]}>
                      {stock.gainLossPercent >= 0 ? '+' : ''}{stock.gainLossPercent?.toFixed(1)}%
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>

            {/* Edit Button */}
            <TouchableOpacity 
              style={styles.editButton}
              onPress={(e) => {
                e.stopPropagation();
                setSelectedHolding(stock);
                setEditModalVisible(true);
              }}
            >
              <Ionicons name="pencil" size={16} color="#667eea" />
            </TouchableOpacity>
          </View>
        ))}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating Add Button */}
      <TouchableOpacity style={styles.fab} onPress={() => {
        console.log('🔵 FAB pressed - Opening modal');
        setAddModalVisible(true);
      }}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      <AddStockModal
        visible={addModalVisible}
        onClose={() => {
          console.log('🔴 Modal closing');
          setAddModalVisible(false);
        }}
        onStockAdded={() => {
          console.log('✅ Stock added callback - Reloading portfolio');
          loadPortfolio();
        }}
      />

      <EditHoldingModal
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        onSave={(quantity, buyPrice) => {
          if (selectedHolding) {
            updatePortfolioStock(selectedHolding.id, quantity, buyPrice);
            loadPortfolio();
          }
        }}
        onDelete={() => {
          if (selectedHolding) {
            deleteFromPortfolio(selectedHolding.id);
            loadPortfolio();
          }
        }}
        holding={selectedHolding}
      />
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
    marginBottom: 24,
  },
  addButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  addButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: 'white',
    padding: 24,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  gainContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gainText: {
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
  gainPercent: {
    fontSize: 16,
  },
  gainPositive: {
    color: '#10b981',
  },
  gainNegative: {
    color: '#ef4444',
  },
  analyticsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  analyticsItem: {
    alignItems: 'center',
    flex: 1,
  },
  analyticsLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  analyticsValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  performersContainer: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  performerItem: {
    flex: 1,
    alignItems: 'center',
  },
  performerDivider: {
    width: 1,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 12,
  },
  performerLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  performerSymbol: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  analyticsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f0f0ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#667eea',
  },
  analyticsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
    marginLeft: 8,
    marginRight: 4,
    flex: 1,
    textAlign: 'center',
  },
  list: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    padding: 16,
    paddingBottom: 8,
  },
  stockCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    position: 'relative',
  },
  stockCardContent: {
    padding: 16,
  },
  editButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  stockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  stockSymbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  stockName: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  sectorBadge: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#e3f2fd',
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  sectorText: {
    fontSize: 10,
    color: '#1976d2',
    fontWeight: '500',
  },
  stockPriceContainer: {
    alignItems: 'flex-end',
  },
  stockPrice: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  stockChange: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },
  stockDetails: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailItem: {
    flex: 1,
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 11,
    color: '#999',
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  fabText: {
    fontSize: 32,
    color: 'white',
    fontWeight: '300',
  },
});
