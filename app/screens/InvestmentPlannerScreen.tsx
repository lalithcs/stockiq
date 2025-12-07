import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ProfileStackParamList } from '../navigation/ProfileStack';
import { getPortfolio } from '../../services/database';
import { getAllSectors, getStocksBySector } from '../../services/stockDatabase';
import { fetchMultipleStocks } from '../../services/yahooFinance';

type Props = NativeStackScreenProps<ProfileStackParamList, 'InvestmentPlanner'>;

interface StockSuggestion {
  symbol: string;
  name: string;
  sector: string;
  suggestedAmount: number;
  suggestedQuantity: number;
  currentPrice: number;
  reason: string;
}

export default function InvestmentPlannerScreen({ navigation }: Props) {
  const [budget, setBudget] = useState('');
  const [riskProfile, setRiskProfile] = useState<'conservative' | 'moderate' | 'aggressive'>('moderate');
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState('');
  const [suggestions, setSuggestions] = useState<StockSuggestion[]>([]);
  const [portfolioSectors, setPortfolioSectors] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadPortfolioSectors();
  }, []);

  const loadPortfolioSectors = () => {
    const holdings = getPortfolio() as any[];
    const sectors = new Set(holdings.map(h => h.sector).filter(Boolean));
    setPortfolioSectors(sectors);
  };

  const generatePlan = async () => {
    if (!budget || parseFloat(budget) <= 0) {
      Alert.alert('Invalid Budget', 'Please enter a valid budget amount');
      return;
    }

    setLoading(true);
    try {
      const budgetAmount = parseFloat(budget);
      const allSectors = getAllSectors();
      
      // Determine sector allocation based on risk profile
      let sectorAllocation: { [key: string]: number } = {};
      
      if (riskProfile === 'conservative') {
        // Conservative: More defensive sectors
        sectorAllocation = {
          'Financial Services': 0.25,
          'Consumer Defensive': 0.20,
          'Healthcare': 0.20,
          'Utilities': 0.15,
          'Technology': 0.10,
          'Industrials': 0.10,
        };
      } else if (riskProfile === 'moderate') {
        // Moderate: Balanced
        sectorAllocation = {
          'Technology': 0.20,
          'Financial Services': 0.20,
          'Healthcare': 0.15,
          'Consumer Cyclical': 0.15,
          'Industrials': 0.15,
          'Energy': 0.15,
        };
      } else {
        // Aggressive: Growth sectors
        sectorAllocation = {
          'Technology': 0.30,
          'Consumer Cyclical': 0.20,
          'Healthcare': 0.15,
          'Financial Services': 0.15,
          'Energy': 0.10,
          'Communication Services': 0.10,
        };
      }

      // Prioritize missing sectors from portfolio
      const missingSectors = Object.keys(sectorAllocation).filter(
        sector => !portfolioSectors.has(sector)
      );

      const selectedStocks: StockSuggestion[] = [];
      
      // First, select stocks from each sector
      const stocksToFetch: Array<{
        stock: any;
        sector: string;
        allocation: number;
        sectorBudget: number;
      }> = [];
      
      for (const [sector, allocation] of Object.entries(sectorAllocation)) {
        const sectorBudget = budgetAmount * allocation;
        const stocks = getStocksBySector(sector);
        
        if (stocks.length === 0) continue;

        // Pick top quality stocks from sector
        const selectedStock = stocks[Math.floor(Math.random() * Math.min(3, stocks.length))];
        stocksToFetch.push({
          stock: selectedStock,
          sector,
          allocation,
          sectorBudget,
        });
      }

      // Fetch all prices with delays between requests
      const selectedStocksWithPrices: StockSuggestion[] = [];
      
      for (let i = 0; i < stocksToFetch.length; i++) {
        const { stock, sector, sectorBudget } = stocksToFetch[i];
        
        setLoadingProgress(`Analyzing ${stock.symbol}... (${i + 1}/${stocksToFetch.length})`);
        
        try {
          // Fetch price for this stock
          const priceData = await fetchMultipleStocks([stock.symbol]);
          const currentPrice = priceData[0]?.price || 0;
          
          if (currentPrice > 0 && currentPrice <= sectorBudget) {
            const quantity = Math.floor(sectorBudget / currentPrice);
            const amount = quantity * currentPrice;
            
            if (quantity > 0) {
              selectedStocksWithPrices.push({
                symbol: stock.symbol,
                name: stock.name,
                sector: stock.sector || 'Unknown',
                suggestedAmount: amount,
                suggestedQuantity: quantity,
                currentPrice,
                reason: missingSectors.includes(sector)
                  ? 'Missing from portfolio - Diversification'
                  : 'Sector allocation',
              });
            }
          }
          
          // Add 2-second delay between each stock fetch
          if (i < stocksToFetch.length - 1) {
            console.log(`⏳ Waiting 2 seconds before next request...`);
            setLoadingProgress(`Waiting... (${i + 1}/${stocksToFetch.length} done)`);
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        } catch (error) {
          console.error(`Error fetching price for ${stock.symbol}:`, error);
          // Continue with next stock even if one fails
        }
      }

      setSuggestions(selectedStocksWithPrices);
      setLoadingProgress('');
      setLoading(false);
    } catch (error) {
      console.error('Error generating plan:', error);
      Alert.alert('Error', 'Failed to generate investment plan');
      setLoading(false);
    }
  };

  const totalInvestment = suggestions.reduce((sum, s) => sum + s.suggestedAmount, 0);
  const remainingBudget = parseFloat(budget || '0') - totalInvestment;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Investment Planner</Text>
        <Text style={styles.subtitle}>
          Get personalized stock suggestions based on your budget and risk profile
        </Text>
      </View>

      {/* Budget Input */}
      <View style={styles.card}>
        <Text style={styles.label}>Investment Budget</Text>
        <View style={styles.inputContainer}>
          <Text style={styles.currencySymbol}>₹</Text>
          <TextInput
            style={styles.input}
            value={budget}
            onChangeText={setBudget}
            placeholder="Enter amount"
            keyboardType="numeric"
          />
        </View>
      </View>

      {/* Risk Profile Selection */}
      <View style={styles.card}>
        <Text style={styles.label}>Risk Profile</Text>
        <View style={styles.riskButtons}>
          <TouchableOpacity
            style={[styles.riskButton, riskProfile === 'conservative' && styles.riskButtonActive]}
            onPress={() => setRiskProfile('conservative')}
          >
            <Ionicons
              name="shield-checkmark"
              size={24}
              color={riskProfile === 'conservative' ? '#fff' : '#667eea'}
            />
            <Text style={[styles.riskText, riskProfile === 'conservative' && styles.riskTextActive]}>
              Conservative
            </Text>
            <Text style={[styles.riskDesc, riskProfile === 'conservative' && styles.riskDescActive]}>
              Low risk, stable returns
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.riskButton, riskProfile === 'moderate' && styles.riskButtonActive]}
            onPress={() => setRiskProfile('moderate')}
          >
            <Ionicons
              name="analytics"
              size={24}
              color={riskProfile === 'moderate' ? '#fff' : '#667eea'}
            />
            <Text style={[styles.riskText, riskProfile === 'moderate' && styles.riskTextActive]}>
              Moderate
            </Text>
            <Text style={[styles.riskDesc, riskProfile === 'moderate' && styles.riskDescActive]}>
              Balanced growth
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.riskButton, riskProfile === 'aggressive' && styles.riskButtonActive]}
            onPress={() => setRiskProfile('aggressive')}
          >
            <Ionicons
              name="rocket"
              size={24}
              color={riskProfile === 'aggressive' ? '#fff' : '#667eea'}
            />
            <Text style={[styles.riskText, riskProfile === 'aggressive' && styles.riskTextActive]}>
              Aggressive
            </Text>
            <Text style={[styles.riskDesc, riskProfile === 'aggressive' && styles.riskDescActive]}>
              High growth potential
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Generate Button */}
      <TouchableOpacity
        style={styles.generateButton}
        onPress={generatePlan}
        disabled={loading}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#fff" />
            {loadingProgress ? (
              <Text style={styles.loadingText}>{loadingProgress}</Text>
            ) : null}
          </View>
        ) : (
          <>
            <Ionicons name="sparkles" size={20} color="#fff" />
            <Text style={styles.generateButtonText}>Generate Investment Plan</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <>
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Investment:</Text>
              <Text style={styles.summaryValue}>₹{totalInvestment.toFixed(0)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Remaining Budget:</Text>
              <Text style={[styles.summaryValue, { color: '#10b981' }]}>
                ₹{remainingBudget.toFixed(0)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Stocks Suggested:</Text>
              <Text style={styles.summaryValue}>{suggestions.length}</Text>
            </View>
          </View>

          <View style={styles.suggestionsHeader}>
            <Text style={styles.sectionTitle}>📈 Suggested Stocks</Text>
          </View>

          {suggestions.map((stock, index) => (
            <View key={index} style={styles.stockCard}>
              <View style={styles.stockHeader}>
                <View style={styles.stockInfo}>
                  <Text style={styles.stockSymbol}>{stock.symbol}</Text>
                  <Text style={styles.stockName}>{stock.name}</Text>
                  <View style={styles.sectorBadge}>
                    <Text style={styles.sectorText}>{stock.sector}</Text>
                  </View>
                </View>
                <View style={styles.priceInfo}>
                  <Text style={styles.currentPrice}>₹{stock.currentPrice.toFixed(0)}</Text>
                  <Text style={styles.priceLabel}>per share</Text>
                </View>
              </View>

              <View style={styles.suggestionDetails}>
                <View style={styles.detailRow}>
                  <Ionicons name="cart" size={16} color="#667eea" />
                  <Text style={styles.detailText}>
                    Buy {stock.suggestedQuantity} shares
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Ionicons name="cash" size={16} color="#667eea" />
                  <Text style={styles.detailText}>
                    Investment: ₹{stock.suggestedAmount.toFixed(0)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Ionicons name="information-circle" size={16} color="#667eea" />
                  <Text style={styles.detailText}>{stock.reason}</Text>
                </View>
              </View>

              <View style={styles.actionButtons}>
                <TouchableOpacity style={styles.viewButton}>
                  <Text style={styles.viewButtonText}>View Details</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.addButton}>
                  <Ionicons name="add-circle" size={20} color="#fff" />
                  <Text style={styles.addButtonText}>Add to Portfolio</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#667eea',
    padding: 20,
    paddingTop: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
  },
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#667eea',
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    paddingVertical: 12,
  },
  riskButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  riskButton: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#667eea',
    backgroundColor: '#fff',
  },
  riskButtonActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  riskText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#667eea',
    marginTop: 8,
  },
  riskTextActive: {
    color: '#fff',
  },
  riskDesc: {
    fontSize: 11,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
  riskDescActive: {
    color: '#fff',
    opacity: 0.9,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#667eea',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  generateButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  summaryCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  suggestionsHeader: {
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  stockCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  stockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  stockInfo: {
    flex: 1,
  },
  stockSymbol: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  stockName: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  sectorBadge: {
    backgroundColor: '#667eea20',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 6,
  },
  sectorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#667eea',
  },
  priceInfo: {
    alignItems: 'flex-end',
  },
  currentPrice: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  priceLabel: {
    fontSize: 11,
    color: '#999',
  },
  suggestionDetails: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  detailText: {
    fontSize: 13,
    color: '#333',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  viewButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#667eea',
    alignItems: 'center',
  },
  viewButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#667eea',
  },
  addButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#667eea',
    gap: 6,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '600',
  },
});
