import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addToPortfolio, addToWatchlist } from '../services/database';
import { fetchStockData } from '../services/yahooFinance';
import { searchAndFetchStock } from '../services/stockSearch';
import { searchStocksWithSector, getStockInfo } from '../services/stockDatabase';

interface Stock {
  symbol: string;
  name: string;
  exchange: string;
  sector?: string;
  industry?: string;
  price?: number;
}

interface AddStockModalProps {
  visible: boolean;
  onClose: () => void;
  onStockAdded: () => void;
}

export default function AddStockModal({ visible, onClose, onStockAdded }: AddStockModalProps) {
  console.log('🎭 AddStockModal rendered, visible:', visible);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Stock[]>([]);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [quantity, setQuantity] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (visible) {
      console.log('🟢 Modal opened!');
    } else {
      console.log('🔴 Modal closed!');
    }
  }, [visible]);

  useEffect(() => {
    if (searchQuery.length > 1) {
      console.log('🔍 Searching for:', searchQuery);
      handleSearch();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const handleSearch = async () => {
    setSearching(true);
    try {
      // First try local database
      const localResults = searchStocksWithSector(searchQuery);
      
      if (localResults.length > 0) {
        console.log('✅ Found in local database:', localResults.length);
        setSearchResults(localResults);
      } else {
        // Fallback to API search
        const results = await searchAndFetchStock(searchQuery);
        console.log('✅ Search results from API:', results.length);
        setSearchResults(results);
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    }
    setSearching(false);
  };

  const handleStockSelect = async (stock: Stock) => {
    console.log('📌 Stock selected:', stock);
    
    // Get sector info from database if not already present
    let enrichedStock = stock;
    if (!stock.sector) {
      const dbInfo = getStockInfo(stock.symbol);
      if (dbInfo) {
        enrichedStock = {
          ...stock,
          sector: dbInfo.sector || 'Other',
          industry: dbInfo.industry,
        };
      }
    }
    
    setSelectedStock(enrichedStock);
    setSearchQuery('');
    setSearchResults([]);

    // Fetch current price
    setLoading(true);
    console.log('💰 Fetching price for:', stock.symbol);
    
    try {
      const stockData = await fetchStockData(stock.symbol);
      console.log('💰 Price data received:', stockData);
      
      if (stockData) {
        setBuyPrice(stockData.price.toFixed(2));
      }
    } catch (error) {
      console.error('❌ Error fetching stock price:', error);
    }
    
    setLoading(false);
  };

  const handleAddStock = async () => {
    console.log('🚀 Add stock button pressed');
    console.log('📊 Selected stock:', selectedStock);
    console.log('📊 Quantity:', quantity);
    console.log('📊 Buy price:', buyPrice);
    
    if (!selectedStock || !quantity || !buyPrice) {
      console.log('❌ Missing information');
      Alert.alert('Missing Information', 'Please fill all fields');
      return;
    }

    const qty = parseFloat(quantity);
    const price = parseFloat(buyPrice);

    console.log('📊 Parsed values - qty:', qty, 'price:', price);

    if (isNaN(qty) || qty <= 0) {
      console.log('❌ Invalid quantity:', qty);
      Alert.alert('Invalid Quantity', 'Please enter a valid quantity');
      return;
    }

    if (isNaN(price) || price <= 0) {
      console.log('❌ Invalid price:', price);
      Alert.alert('Invalid Price', 'Please enter a valid price');
      return;
    }

    setLoading(true);
    try {
      const stockToAdd = {
        symbol: selectedStock.symbol,
        companyName: selectedStock.name,
        quantity: qty,
        buyPrice: price,
        buyDate: new Date().toISOString().split('T')[0],
        sector: selectedStock.sector || selectedStock.industry || 'Other',
      };
      console.log('💾 Adding to portfolio:', stockToAdd);
      
      const result = await addToPortfolio(stockToAdd);
      console.log('✅ Portfolio add result:', result);

      Alert.alert('Success', `${selectedStock.name} added to portfolio!`);
      
      // Reset form
      setSelectedStock(null);
      setQuantity('');
      setBuyPrice('');
      setSearchQuery('');
      
      console.log('🔄 Calling onStockAdded callback');
      onStockAdded();
      console.log('🚪 Closing modal');
      onClose();
    } catch (error) {
      console.error('❌ Error adding stock:', error);
      Alert.alert('Error', 'Failed to add stock. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToWatchlist = async () => {
    console.log('👀 Add to watchlist button pressed');
    console.log('📊 Selected stock:', selectedStock);
    
    if (!selectedStock) {
      console.log('❌ No stock selected');
      Alert.alert('Missing Information', 'Please select a stock');
      return;
    }

    setLoading(true);
    try {
      const stockToAdd = {
        symbol: selectedStock.symbol,
        companyName: selectedStock.name,
        sector: selectedStock.sector || selectedStock.industry || 'Other',
      };
      console.log('👀 Adding to watchlist:', stockToAdd);
      
      const result = await addToWatchlist(stockToAdd);
      console.log('✅ Watchlist add result:', result);

      Alert.alert('Success', `${selectedStock.name} added to watchlist!`);
      
      // Reset form
      setSelectedStock(null);
      setSearchQuery('');
      
      console.log('🔄 Calling onStockAdded callback');
      onStockAdded();
      console.log('🚪 Closing modal');
      onClose();
    } catch (error) {
      console.error('❌ Error adding to watchlist:', error);
      Alert.alert('Error', 'Failed to add stock to watchlist. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetModal = () => {
    setSelectedStock(null);
    setQuantity('');
    setBuyPrice('');
    setSearchQuery('');
    setSearchResults([]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Add Stock</Text>
            <TouchableOpacity onPress={() => { resetModal(); onClose(); }}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
          </View>

          {/* Search or Selected Stock */}
          {!selectedStock ? (
            <View style={styles.searchSection}>
              <View style={styles.searchBar}>
                <Ionicons name="search" size={20} color="#999" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search stocks..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>

              {searching && (
                <ActivityIndicator style={styles.loader} color="#667eea" />
              )}

              <FlatList
                data={searchResults}
                keyExtractor={(item) => item.symbol}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.resultItem}
                    onPress={() => handleStockSelect(item)}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.resultSymbol}>{item.symbol}</Text>
                        <View style={[styles.exchangeBadge, { 
                          backgroundColor: item.symbol.includes('.NS') ? '#e3f2fd' : '#fff3e0' 
                        }]}>
                          <Text style={[styles.exchangeText, {
                            color: item.symbol.includes('.NS') ? '#1976d2' : '#f57c00'
                          }]}>
                            {item.symbol.includes('.NS') ? 'NSE' : 'BSE'}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.resultName}>{item.name}</Text>
                      {item.sector && (
                        <Text style={styles.resultSector}>{item.sector}</Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#999" />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  searchQuery.length > 0 && !searching ? (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No stocks found</Text>
                      <Text style={styles.emptyHint}>
                        Try searching with stock symbol (e.g., RELIANCE, TCS)
                      </Text>
                    </View>
                  ) : null
                }
              />
            </View>
          ) : (
            <View style={styles.formSection}>
              {/* Selected Stock Display */}
              <View style={styles.selectedStock}>
                <View>
                  <Text style={styles.selectedSymbol}>{selectedStock.symbol}</Text>
                  <Text style={styles.selectedName}>{selectedStock.name}</Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedStock(null)}>
                  <Text style={styles.changeButton}>Change</Text>
                </TouchableOpacity>
              </View>

              {/* Input Fields */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Quantity</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter quantity"
                  value={quantity}
                  onChangeText={setQuantity}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Buy Price (₹)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter buy price"
                  value={buyPrice}
                  onChangeText={setBuyPrice}
                />
              </View>

              {/* Action Buttons */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.portfolioButton, loading && styles.addButtonDisabled]}
                  onPress={handleAddStock}
                  disabled={loading === true}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="briefcase" size={20} color="#fff" />
                      <Text style={styles.actionButtonText}>Add to Portfolio</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.watchlistButton, loading && styles.addButtonDisabled]}
                  onPress={handleAddToWatchlist}
                  disabled={loading === true}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="eye" size={20} color="#fff" />
                      <Text style={styles.actionButtonText}>Add to Watchlist</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    height: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  searchSection: {
    flex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 12,
    marginBottom: 15,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: '#333',
  },
  loader: {
    marginVertical: 20,
  },
  resultItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  resultSymbol: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  resultName: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  resultSector: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    fontStyle: 'italic',
  },
  exchangeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  exchangeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 40,
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 16,
    marginBottom: 8,
  },
  emptyHint: {
    textAlign: 'center',
    color: '#ccc',
    fontSize: 12,
  },
  formSection: {
    flex: 1,
  },
  selectedStock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f9ff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
  },
  selectedSymbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#667eea',
  },
  selectedName: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  changeButton: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    color: '#333',
  },
  addButton: {
    backgroundColor: '#667eea',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  actionButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  portfolioButton: {
    backgroundColor: '#667eea',
  },
  watchlistButton: {
    backgroundColor: '#10b981',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
