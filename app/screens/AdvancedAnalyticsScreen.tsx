import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { getPortfolio } from '../../services/database';
import { fetchMultipleStocks, fetchHistoricalData } from '../../services/yahooFinance';
import { PieChart, LineChart } from 'react-native-chart-kit';
import type { ProfileStackParamList } from '../navigation/ProfileStack';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { loadPrebuiltStockData, updatePortfolioSectors } from '../../services/stockDatabase';
import {
  calculateRSI,
  calculateBollingerBands,
  calculateVolatility,
  predictNextPrice,
  getTrend,
  generateRecommendation,
  calculatePortfolioHealth,
  calculateDiversificationScore,
  calculateRiskScore,
} from '../../services/analytics';
import { getCachedAnalysis, saveAnalyticsCache } from '../../services/analyticsCache';

type ProfileProps = NativeStackScreenProps<ProfileStackParamList, 'Analytics'>;
type HomeProps = NativeStackScreenProps<HomeStackParamList, 'AdvancedAnalytics'>;
type Props = ProfileProps | HomeProps;

const screenWidth = Dimensions.get('window').width;

export default function AdvancedAnalyticsScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState({ current: 0, total: 0, symbol: '' });
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [selectedTab, setSelectedTab] = useState<'overview' | 'predictions' | 'recommendations'>('overview');
  const [portfolioHealth, setPortfolioHealth] = useState<any>(null);
  const [diversification, setDiversification] = useState<any>(null);
  const [stockAnalysis, setStockAnalysis] = useState<Map<string, any>>(new Map());
  const [sectorData, setSectorData] = useState<any[]>([]);

  useFocusEffect(
    React.useCallback(() => {
      loadAdvancedAnalytics();
    }, [])
  );

  const handleRefreshSectors = () => {
    Alert.alert(
      'Refresh Analytics',
      'This will reload all analytics data with latest calculations.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Refresh',
          onPress: async () => {
            try {
              setLoading(true);
              
              // Reload all analytics
              await loadAdvancedAnalytics();
              
              Alert.alert('Success', 'Analytics refreshed successfully!');
            } catch (error) {
              console.error('Error refreshing analytics:', error);
              Alert.alert('Error', 'Failed to refresh analytics');
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const loadAdvancedAnalytics = async () => {
    try {
      setLoading(true);
      const holdings = getPortfolio() as any[];

      if (holdings.length === 0) {
        setLoading(false);
        return;
      }

      // Fetch current prices
      const symbols = holdings.map(h => h.symbol);
      const pricesData = await fetchMultipleStocks(symbols);

      // Enrich holdings with current prices
      const enrichedHoldings = holdings.map(holding => {
        const priceData = pricesData.find(p => p.symbol === holding.symbol);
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

      // Calculate portfolio health
      const health = calculatePortfolioHealth(enrichedHoldings);
      setPortfolioHealth(health);

      // Calculate diversification
      const div = calculateDiversificationScore(enrichedHoldings);
      setDiversification(div);

      // Calculate sector allocation
      const sectorMap = new Map<string, number>();
      let total = 0;

      enrichedHoldings.forEach(h => {
        const sector = h.sector || 'Unknown';
        const value = h.currentValue || 0;
        sectorMap.set(sector, (sectorMap.get(sector) || 0) + value);
        total += value;
      });

      const colors = ['#667eea', '#f97316', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#f59e0b', '#ec4899'];
      const sectors = Array.from(sectorMap.entries()).map(([sector, value], index) => ({
        name: sector,
        value,
        percentage: parseFloat(((value / total) * 100).toFixed(1)),
        color: colors[index % colors.length],
        legendFontColor: '#333',
        legendFontSize: 12,
      }));

      setSectorData(sectors);

      // Analyze each stock with rate limiting
      const analysisMap = new Map();
      setLoadingProgress({ current: 0, total: enrichedHoldings.length, symbol: '' });
      
      for (let i = 0; i < enrichedHoldings.length; i++) {
        const holding = enrichedHoldings[i];
        
        setLoadingProgress({ current: i + 1, total: enrichedHoldings.length, symbol: holding.symbol });
        
        try {
          // Check cache first
          const cachedAnalysis = await getCachedAnalysis(holding.symbol);
          
          if (cachedAnalysis) {
            console.log(`📦 Using cached analysis for ${holding.symbol}`);
            analysisMap.set(holding.symbol, cachedAnalysis);
            continue; // Skip API call
          }
          
          // Add delay between requests to avoid rate limiting
          if (i > 0) {
            await new Promise(resolve => setTimeout(resolve, 1500)); // 1.5 second delay
          }
          
          const historicalData = await fetchHistoricalData(holding.symbol, '3mo');
          
          if (historicalData && historicalData.prices.length > 20) {
            const prices = historicalData.prices;
            const rsi = calculateRSI(prices);
            const bollinger = calculateBollingerBands(prices);
            const volatility = calculateVolatility(prices);
            const trend = getTrend(prices);
            const prediction = predictNextPrice(prices);
            const recommendation = generateRecommendation(
              holding.currentPrice,
              prediction,
              rsi,
              trend,
              bollinger
            );
            const risk = calculateRiskScore(holding, volatility);

            const analysisData = {
              rsi,
              bollinger,
              volatility,
              trend,
              prediction,
              recommendation,
              risk,
              prices: prices.slice(-30), // Last 30 days for chart
            };
            
            analysisMap.set(holding.symbol, analysisData);
            
            // Save to cache
            await saveAnalyticsCache(holding.symbol, analysisData);
            
            console.log(`✅ Analyzed ${holding.symbol} (${i + 1}/${enrichedHoldings.length})`);
          }
        } catch (error: any) {
          console.error(`Error analyzing ${holding.symbol}:`, error.message || error);
          
          // If rate limited, wait longer before next request
          if (error.message?.includes('Rate limit') || error.message?.includes('Too frequent')) {
            console.log('⏳ Rate limited - waiting 3 seconds...');
            await new Promise(resolve => setTimeout(resolve, 3000));
          }
        }
      }

      setStockAnalysis(analysisMap);
      console.log(`✅ Analysis complete: ${analysisMap.size}/${enrichedHoldings.length} stocks analyzed`);
      setLoading(false);
    } catch (error) {
      console.error('Error loading advanced analytics:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Analyzing portfolio...</Text>
        {loadingProgress.total > 0 && (
          <>
            <Text style={styles.progressText}>
              {loadingProgress.current} / {loadingProgress.total} stocks
            </Text>
            <Text style={styles.currentStockText}>
              {loadingProgress.symbol}
            </Text>
          </>
        )}
      </View>
    );
  }

  if (portfolio.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyIcon}>📊</Text>
        <Text style={styles.emptyTitle}>No Data Available</Text>
        <Text style={styles.emptyText}>Add stocks to see advanced analytics</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with Tabs */}
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'overview' && styles.tabActive]}
          onPress={() => setSelectedTab('overview')}
        >
          <Text style={[styles.tabText, selectedTab === 'overview' && styles.tabTextActive]}>
            Overview
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'predictions' && styles.tabActive]}
          onPress={() => setSelectedTab('predictions')}
        >
          <Text style={[styles.tabText, selectedTab === 'predictions' && styles.tabTextActive]}>
            Predictions
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'recommendations' && styles.tabActive]}
          onPress={() => setSelectedTab('recommendations')}
        >
          <Text style={[styles.tabText, selectedTab === 'recommendations' && styles.tabTextActive]}>
            Tips
          </Text>
        </TouchableOpacity>
        
        {/* Refresh Sectors Button */}
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={handleRefreshSectors}
        >
          <Ionicons name="refresh" size={20} color="#667eea" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Portfolio Health Card */}
        {selectedTab === 'overview' && portfolioHealth && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Portfolio Health</Text>
              <View style={styles.healthContainer}>
                <View style={styles.gradeCircle}>
                  <Text style={styles.gradeText}>{portfolioHealth.grade}</Text>
                  <Text style={styles.scoreText}>{Math.round(portfolioHealth.score)}/100</Text>
                </View>
                <View style={styles.healthInsights}>
                  {portfolioHealth.insights.map((insight: string, index: number) => (
                    <Text key={index} style={styles.insightText}>
                      {insight}
                    </Text>
                  ))}
                </View>
              </View>
            </View>

            {/* Diversification Score */}
            {diversification && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Diversification Analysis</Text>
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${diversification.score}%` }]} />
                </View>
                <Text style={styles.scoreLabel}>
                  Score: {diversification.score.toFixed(0)}/100 - {diversification.analysis}
                </Text>
                {diversification.recommendations.length > 0 && (
                  <View style={styles.recommendations}>
                    {diversification.recommendations.map((rec: string, index: number) => (
                      <Text key={index} style={styles.recommendationText}>
                        • {rec}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* Sector Allocation */}
            {sectorData.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Sector Allocation</Text>
                <PieChart
                  data={sectorData.map(s => ({
                    ...s,
                    name: `${s.name} (${s.percentage.toFixed(1)}%)`,
                  }))}
                  width={screenWidth - 64}
                  height={220}
                  chartConfig={{
                    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  }}
                  accessor="percentage"
                  backgroundColor="transparent"
                  paddingLeft="15"
                />
              </View>
            )}
          </>
        )}

        {/* Price Predictions */}
        {selectedTab === 'predictions' && (
          <>
            {stockAnalysis.size < portfolio.length && (
              <View style={styles.warningCard}>
                <Ionicons name="information-circle" size={20} color="#f59e0b" />
                <Text style={styles.warningText}>
                  Analyzed {stockAnalysis.size} of {portfolio.length} stocks. Some data may be incomplete due to API limits.
                </Text>
              </View>
            )}
            {portfolio.map(holding => {
              const analysis = stockAnalysis.get(holding.symbol);
              if (!analysis) return null;

              return (
                <View key={holding.symbol} style={styles.card}>
                  <View style={styles.stockHeader}>
                    <View>
                      <Text style={styles.stockSymbol}>{holding.symbol}</Text>
                      <Text style={styles.stockName}>{holding.company_name}</Text>
                    </View>
                    <View style={styles.currentPriceBox}>
                      <Text style={styles.currentPriceLabel}>Current</Text>
                      <Text style={styles.currentPrice}>₹{holding.currentPrice.toFixed(0)}</Text>
                    </View>
                  </View>

                  {/* Price Prediction */}
                  <View style={styles.predictionBox}>
                    <Text style={styles.predictionLabel}>Next Day Prediction</Text>
                    <Text style={[styles.predictionPrice, analysis.prediction.predicted > holding.currentPrice ? styles.bullish : styles.bearish]}>
                      ₹{analysis.prediction.predicted.toFixed(0)}
                    </Text>
                    <Text style={styles.predictionChange}>
                      {analysis.prediction.predicted > holding.currentPrice ? '↑' : '↓'} 
                      {' '}
                      {Math.abs(((analysis.prediction.predicted - holding.currentPrice) / holding.currentPrice) * 100).toFixed(1)}%
                    </Text>
                    <View style={styles.confidenceBadge}>
                      <Text style={styles.confidenceText}>
                        {analysis.prediction.confidence.toUpperCase()} confidence
                      </Text>
                    </View>
                  </View>

                  {/* Price Range */}
                  <View style={styles.rangeBox}>
                    <View style={styles.rangeItem}>
                      <Text style={styles.rangeLabel}>Lower Bound</Text>
                      <Text style={styles.rangeValue}>₹{analysis.prediction.lowerBound.toFixed(0)}</Text>
                    </View>
                    <View style={styles.rangeItem}>
                      <Text style={styles.rangeLabel}>Upper Bound</Text>
                      <Text style={styles.rangeValue}>₹{analysis.prediction.upperBound.toFixed(0)}</Text>
                    </View>
                  </View>

                  {/* Technical Indicators */}
                  <View style={styles.indicatorsGrid}>
                    <View style={styles.indicator}>
                      <Text style={styles.indicatorLabel}>RSI</Text>
                      <Text style={[styles.indicatorValue, 
                        analysis.rsi < 30 ? styles.bullish : analysis.rsi > 70 ? styles.bearish : styles.neutral]}>
                        {analysis.rsi.toFixed(0)}
                      </Text>
                      <Text style={styles.indicatorStatus}>
                        {analysis.rsi < 30 ? 'Oversold' : analysis.rsi > 70 ? 'Overbought' : 'Neutral'}
                      </Text>
                    </View>

                    <View style={styles.indicator}>
                      <Text style={styles.indicatorLabel}>Trend</Text>
                      <Text style={[styles.indicatorValue,
                        analysis.trend.direction === 'bullish' ? styles.bullish :
                        analysis.trend.direction === 'bearish' ? styles.bearish : styles.neutral]}>
                        {analysis.trend.direction === 'bullish' ? '↑' : 
                         analysis.trend.direction === 'bearish' ? '↓' : '→'}
                      </Text>
                      <Text style={styles.indicatorStatus}>
                        {analysis.trend.direction.toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.indicator}>
                      <Text style={styles.indicatorLabel}>Risk</Text>
                      <Text style={[styles.indicatorValue,
                        analysis.risk.level === 'low' ? styles.bullish :
                        analysis.risk.level === 'high' || analysis.risk.level === 'very high' ? styles.bearish : styles.neutral]}>
                        {analysis.risk.score.toFixed(0)}
                      </Text>
                      <Text style={styles.indicatorStatus}>
                        {analysis.risk.level.toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.indicator}>
                      <Text style={styles.indicatorLabel}>Volatility</Text>
                      <Text style={styles.indicatorValue}>
                        {analysis.volatility.toFixed(1)}
                      </Text>
                      <Text style={styles.indicatorStatus}>
                        {analysis.volatility > 5 ? 'High' : analysis.volatility > 2 ? 'Medium' : 'Low'}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </>
        )}

        {/* Recommendations */}
        {selectedTab === 'recommendations' && (
          <>
            {/* Portfolio Recommendations Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>📊 Portfolio Recommendations</Text>
              
              {/* Sector Performance */}
              <View style={styles.recommendationSection}>
                <Text style={styles.sectionSubtitle}>🎯 Best Performing Sectors</Text>
                {sectorData
                  .sort((a, b) => {
                    const aHoldings = portfolio.filter(h => h.sector === a.name);
                    const bHoldings = portfolio.filter(h => h.sector === b.name);
                    const aReturn = aHoldings.reduce((sum, h) => sum + (h.gainLossPercent || 0), 0) / aHoldings.length;
                    const bReturn = bHoldings.reduce((sum, h) => sum + (h.gainLossPercent || 0), 0) / bHoldings.length;
                    return bReturn - aReturn;
                  })
                  .slice(0, 3)
                  .map((sector, index) => {
                    const sectorHoldings = portfolio.filter(h => h.sector === sector.name);
                    const avgReturn = sectorHoldings.reduce((sum, h) => sum + (h.gainLossPercent || 0), 0) / sectorHoldings.length;
                    return (
                      <View key={sector.name} style={styles.performanceBadge}>
                        <Text style={styles.rankNumber}>{index + 1}</Text>
                        <View style={styles.performanceInfo}>
                          <Text style={styles.sectorPerformanceName}>{sector.name}</Text>
                          <Text style={[styles.performanceReturn, { color: avgReturn >= 0 ? '#10b981' : '#ef4444' }]}>
                            {avgReturn >= 0 ? '+' : ''}{avgReturn.toFixed(1)}% avg return
                          </Text>
                        </View>
                      </View>
                    );
                  })}
              </View>

              {/* Underrepresented Sectors */}
              <View style={styles.recommendationSection}>
                <Text style={styles.sectionSubtitle}>💡 Diversification Opportunities</Text>
                {(() => {
                  const allSectors = ['Technology', 'Financial Services', 'Healthcare', 'Energy', 
                                     'Consumer Cyclical', 'Consumer Defensive', 'Basic Materials', 
                                     'Utilities', 'Industrials', 'Communication Services', 'Real Estate'];
                  const portfolioSectors = new Set(portfolio.map(h => h.sector).filter(Boolean));
                  const missingSectors = allSectors.filter(s => !portfolioSectors.has(s));
                  
                  if (missingSectors.length > 0) {
                    return missingSectors.slice(0, 3).map(sector => (
                      <View key={sector} style={styles.suggestionItem}>
                        <Ionicons name="add-circle-outline" size={20} color="#667eea" />
                        <Text style={styles.suggestionText}>
                          Consider adding {sector} stocks to your portfolio
                        </Text>
                      </View>
                    ));
                  } else {
                    return (
                      <View style={styles.suggestionItem}>
                        <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                        <Text style={[styles.suggestionText, { color: '#10b981' }]}>
                          ✅ Portfolio covers all major sectors
                        </Text>
                      </View>
                    );
                  }
                })()}
              </View>

              {/* Rebalancing Suggestions */}
              <View style={styles.recommendationSection}>
                <Text style={styles.sectionSubtitle}>⚖️ Portfolio Rebalancing</Text>
                {(() => {
                  const overweightSectors = sectorData.filter(s => s.percentage > 40);
                  if (overweightSectors.length > 0) {
                    return overweightSectors.map(sector => (
                      <View key={sector.name} style={styles.suggestionItem}>
                        <Ionicons name="warning-outline" size={20} color="#f59e0b" />
                        <Text style={styles.suggestionText}>
                          {sector.name} is {sector.percentage.toFixed(0)}% of portfolio - consider reducing concentration
                        </Text>
                      </View>
                    ));
                  }
                  
                  const underperformingSectors = sectorData
                    .map(sector => {
                      const sectorHoldings = portfolio.filter(h => h.sector === sector.name);
                      const avgReturn = sectorHoldings.reduce((sum, h) => sum + (h.gainLossPercent || 0), 0) / sectorHoldings.length;
                      return { ...sector, avgReturn };
                    })
                    .filter(s => s.avgReturn < -10 && s.percentage > 15);
                  
                  if (underperformingSectors.length > 0) {
                    return underperformingSectors.map(sector => (
                      <View key={sector.name} style={styles.suggestionItem}>
                        <Ionicons name="trending-down" size={20} color="#ef4444" />
                        <Text style={styles.suggestionText}>
                          {sector.name} underperforming ({sector.avgReturn.toFixed(1)}%) - review holdings
                        </Text>
                      </View>
                    ));
                  }
                  
                  return (
                    <View style={styles.suggestionItem}>
                      <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                      <Text style={[styles.suggestionText, { color: '#10b981' }]}>
                        Portfolio allocation looks balanced
                      </Text>
                    </View>
                  );
                })()}
              </View>
            </View>

            {/* Individual Stock Recommendations */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>📈 Individual Stock Actions</Text>
            </View>
            
            {stockAnalysis.size < portfolio.length && (
              <View style={styles.warningCard}>
                <Ionicons name="information-circle" size={20} color="#f59e0b" />
                <Text style={styles.warningText}>
                  Analyzed {stockAnalysis.size} of {portfolio.length} stocks. Some recommendations may be unavailable.
                </Text>
              </View>
            )}
            {portfolio.map(holding => {
              const analysis = stockAnalysis.get(holding.symbol);
              if (!analysis) return null;

              const { recommendation } = analysis;
              const actionColor = 
                recommendation.action.includes('buy') ? '#10b981' :
                recommendation.action.includes('sell') ? '#ef4444' : '#f59e0b';

              return (
                <View key={holding.symbol} style={styles.card}>
                  <View style={styles.stockHeader}>
                    <View>
                      <Text style={styles.stockSymbol}>{holding.symbol}</Text>
                      <Text style={styles.stockName}>{holding.company_name}</Text>
                    </View>
                    <View style={[styles.actionBadge, { backgroundColor: actionColor }]}>
                      <Text style={styles.actionText}>{recommendation.action.toUpperCase()}</Text>
                    </View>
                  </View>

                  {/* Confidence */}
                  <View style={styles.confidenceContainer}>
                    <Text style={styles.confidenceLabel}>Confidence</Text>
                    <View style={styles.confidenceBar}>
                      <View style={[styles.confidenceBarFill, { width: `${recommendation.confidence}%`, backgroundColor: actionColor }]} />
                    </View>
                    <Text style={styles.confidencePercent}>{recommendation.confidence}%</Text>
                  </View>

                  {/* Reasons */}
                  <View style={styles.reasonsBox}>
                    <Text style={styles.reasonsTitle}>Analysis:</Text>
                    {recommendation.reasons.map((reason: string, index: number) => (
                      <Text key={index} style={styles.reasonText}>• {reason}</Text>
                    ))}
                  </View>

                  {/* Targets */}
                  <View style={styles.targetsGrid}>
                    <View style={styles.targetBox}>
                      <Text style={styles.targetLabel}>Stop Loss</Text>
                      <Text style={[styles.targetValue, styles.bearish]}>
                        ₹{recommendation.targets.stop_loss.toFixed(0)}
                      </Text>
                    </View>
                    <View style={styles.targetBox}>
                      <Text style={styles.targetLabel}>Target 1</Text>
                      <Text style={[styles.targetValue, styles.bullish]}>
                        ₹{recommendation.targets.target_1.toFixed(0)}
                      </Text>
                    </View>
                    <View style={styles.targetBox}>
                      <Text style={styles.targetLabel}>Target 2</Text>
                      <Text style={[styles.targetValue, styles.bullish]}>
                        ₹{recommendation.targets.target_2.toFixed(0)}
                      </Text>
                    </View>
                  </View>

                  {/* Risk Factors */}
                  {analysis.risk.factors.length > 0 && (
                    <View style={styles.riskBox}>
                      <Text style={styles.riskTitle}>⚠️ Risk Factors:</Text>
                      {analysis.risk.factors.map((factor: string, index: number) => (
                        <Text key={index} style={styles.riskText}>• {factor}</Text>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </>
        )}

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
  progressText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
  },
  currentStockText: {
    marginTop: 4,
    fontSize: 13,
    color: '#999',
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#667eea',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  tabTextActive: {
    color: '#667eea',
  },
  refreshButton: {
    padding: 12,
    marginLeft: 8,
  },
  content: {
    flex: 1,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#f59e0b',
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: '#92400e',
    marginLeft: 8,
    lineHeight: 18,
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
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  healthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gradeCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  gradeText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  scoreText: {
    fontSize: 12,
    color: '#fff',
    marginTop: 4,
  },
  healthInsights: {
    flex: 1,
  },
  insightText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
    lineHeight: 18,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 4,
  },
  scoreLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  recommendations: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  recommendationText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
    lineHeight: 18,
  },
  stockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  stockSymbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  stockName: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  currentPriceBox: {
    alignItems: 'flex-end',
  },
  currentPriceLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  currentPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  predictionBox: {
    backgroundColor: '#f9f9f9',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  predictionLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  predictionPrice: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  predictionChange: {
    fontSize: 16,
    color: '#666',
    marginTop: 4,
  },
  confidenceBadge: {
    backgroundColor: '#667eea',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 12,
  },
  confidenceText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  rangeBox: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  rangeItem: {
    alignItems: 'center',
  },
  rangeLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  rangeValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  indicatorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  indicator: {
    width: '48%',
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  indicatorLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  indicatorValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  indicatorStatus: {
    fontSize: 11,
    color: '#666',
    textTransform: 'capitalize',
  },
  actionBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  actionText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  confidenceContainer: {
    marginBottom: 16,
  },
  confidenceLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  confidenceBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  confidenceBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  confidencePercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
  },
  reasonsBox: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  reasonsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  reasonText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
    lineHeight: 18,
  },
  targetsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  targetBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  targetLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  targetValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  riskBox: {
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 8,
  },
  riskTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#991b1b',
    marginBottom: 8,
  },
  riskText: {
    fontSize: 12,
    color: '#991b1b',
    marginBottom: 4,
  },
  bullish: {
    color: '#10b981',
  },
  bearish: {
    color: '#ef4444',
  },
  neutral: {
    color: '#666',
  },
  recommendationSection: {
    marginBottom: 20,
  },
  sectionSubtitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  performanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9ff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  rankNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#667eea',
    width: 32,
    textAlign: 'center',
  },
  performanceInfo: {
    flex: 1,
    marginLeft: 8,
  },
  sectorPerformanceName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  performanceReturn: {
    fontSize: 13,
    fontWeight: '600',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  suggestionText: {
    flex: 1,
    fontSize: 13,
    color: '#333',
    marginLeft: 8,
    lineHeight: 18,
  },
});
