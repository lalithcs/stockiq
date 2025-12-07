import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { initDatabase, getWatchlist, removeFromWatchlist, addToPortfolio } from '../../services/database';
import { fetchMultipleStocks } from '../../services/yahooFinance';
import AddStockModal from '../../components/AddStockModal';
import type { WatchlistStackParamList } from '../navigation/WatchlistStack';

interface WatchlistStock {
  id: number;
  symbol: string;
  name: string;
  currentPrice?: number;
  change?: number;
  changePercent?: number;
}

type Props = NativeStackScreenProps<WatchlistStackParamList, 'WatchlistMain'>;

const REFRESH_COOLDOWN = 3000; // 3 seconds

export default function WatchlistScreen({ navigation }: Props) {
  const [watchlist, setWatchlist] = useState<WatchlistStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const lastRefreshTime = useRef<number>(0);

  useEffect(() => {
    initDatabase();
    loadWatchlist();
  }, []);

  const loadWatchlist = async () => {
    try {
      const stocks = await getWatchlist();
      
      if (stocks.length > 0) {
        // Fetch current prices
        const symbols = stocks.map(s => s.symbol);
        const stocksData = await fetchMultipleStocks(symbols);
        
        // Enrich with price data
        const enrichedStocks = stocks.map(stock => {
          const data = stocksData.find(d => d.symbol === stock.symbol);
          return {
            ...stock,
            currentPrice: data?.price,
            change: data?.change,
            changePercent: data?.changePercent,
          };
        });
        
        setWatchlist(enrichedStocks);
      } else {
        setWatchlist([]);
      }
    } catch (error) {
      console.error('Failed to load watchlist:', error);
      Alert.alert('Error', 'Failed to load watchlist');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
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
    loadWatchlist();
  };

  const handleRemoveStock = (id: number, name: string) => {
    Alert.alert(
      'Remove Stock',
      `Remove ${name} from watchlist?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await removeFromWatchlist(id);
            loadWatchlist();
          },
        },
      ]
    );
  };

  const handleAddToPortfolio = (stock: WatchlistStock) => {
    interface PortfolioStock {
      symbol: string;
      companyName: string;
      quantity: number;
      buyPrice: number;
      buyDate: string;
    }

    Alert.prompt(
      'Add to Portfolio',
      `Enter quantity for ${stock.name}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: async (quantity?: string) => {
            const qty = parseFloat(quantity || '0');
            if (qty > 0 && stock.currentPrice) {
              await addToPortfolio({
                symbol: stock.symbol,
                companyName: stock.name,
                quantity: qty,
                buyPrice: stock.currentPrice,
                buyDate: new Date().toISOString().split('T')[0]
              } as PortfolioStock);
              Alert.alert('Success', `${stock.name} added to portfolio!`);
            }
          },
        },
      ],
      'plain-text',
      '',
      'numeric'
    );
  };

  const renderStock = ({ item }: { item: WatchlistStock }) => (
    <TouchableOpacity 
      style={styles.stockCard}
      onPress={() => navigation.navigate('StockDetail', { 
        symbol: item.symbol, 
        companyName: item.name 
      })}
    >
      <View style={styles.stockInfo}>
        <View style={styles.stockHeader}>
          <Text style={styles.symbol}>{item.symbol}</Text>
          <TouchableOpacity 
            onPress={(e) => {
              e.stopPropagation();
              handleRemoveStock(item.id, item.name);
            }}
          >
            <Ionicons name="trash-outline" size={20} color="#ff4444" />
          </TouchableOpacity>
        </View>
        <Text style={styles.name}>{item.name}</Text>
        
        {item.currentPrice && (
          <View style={styles.priceRow}>
            <Text style={styles.price}>₹{item.currentPrice.toFixed(2)}</Text>
            <View style={[
              styles.changeContainer,
              { backgroundColor: (item.change || 0) >= 0 ? '#e8f5e9' : '#ffebee' }
            ]}>
              <Ionicons
                name={(item.change || 0) >= 0 ? 'arrow-up' : 'arrow-down'}
                size={12}
                color={(item.change || 0) >= 0 ? '#4caf50' : '#f44336'}
                style={{ marginRight: 4 }}
              />
              <Text style={[
                styles.change,
                { color: (item.change || 0) >= 0 ? '#4caf50' : '#f44336' }
              ]}>
                {Math.abs(item.change || 0).toFixed(2)} ({Math.abs(item.changePercent || 0).toFixed(2)}%)
              </Text>
            </View>
          </View>
        )}
      </View>
      
      <TouchableOpacity
        style={styles.addButton}
        onPress={(e) => {
          e.stopPropagation();
          handleAddToPortfolio(item);
        }}
      >
        <Ionicons name="add-circle" size={28} color="#667eea" />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Watchlist</Text>
        <TouchableOpacity
          style={styles.addHeaderButton}
          onPress={() => setAddModalVisible(true)}
        >
          <Ionicons name="add" size={24} color="#667eea" />
        </TouchableOpacity>
      </View>

      {watchlist.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="star-outline" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No Stocks in Watchlist</Text>
          <Text style={styles.emptyText}>
            Add stocks to track their prices and performance
          </Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => setAddModalVisible(true)}
          >
            <Text style={styles.emptyButtonText}>Add Stock</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={watchlist}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderStock}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
            />
          }
        />
      )}

      <AddStockModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onStockAdded={loadWatchlist}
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
  },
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
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  addHeaderButton: {
    padding: 8,
  },
  listContainer: {
    padding: 15,
  },
  stockCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  stockInfo: {
    flex: 1,
  },
  stockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  symbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  name: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  price: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  changeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 10,
  },
  change: {
    fontSize: 12,
    fontWeight: '600',
  },
  addButton: {
    padding: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
  },
  emptyButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
