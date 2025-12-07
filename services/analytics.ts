import { StockData } from '../types';

// Calculate Simple Moving Average
export const calculateSMA = (prices: number[], period: number): number => {
  if (prices.length < period) return prices[prices.length - 1] || 0;
  const slice = prices.slice(-period);
  return slice.reduce((sum, price) => sum + price, 0) / period;
};

// Calculate Exponential Moving Average
export const calculateEMA = (prices: number[], period: number): number => {
  if (prices.length < period) return prices[prices.length - 1] || 0;
  
  const multiplier = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((sum, price) => sum + price, 0) / period;
  
  for (let i = period; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
  }
  
  return ema;
};

// Calculate Relative Strength Index
export const calculateRSI = (prices: number[], period: number = 14): number => {
  if (prices.length < period + 1) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = prices.length - period; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    if (change > 0) gains += change;
    else losses += Math.abs(change);
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
};

// Calculate MACD (Moving Average Convergence Divergence)
export const calculateMACD = (prices: number[]): {
  macd: number;
  signal: number;
  histogram: number;
} => {
  const ema12 = calculateEMA(prices, 12);
  const ema26 = calculateEMA(prices, 26);
  const macd = ema12 - ema26;
  
  // Signal line is 9-day EMA of MACD
  const macdValues = [macd]; // Simplified - in production, calculate for all points
  const signal = macd; // Simplified
  const histogram = macd - signal;

  return { macd, signal, histogram };
};

// Calculate Bollinger Bands
export const calculateBollingerBands = (prices: number[], period: number = 20, stdDev: number = 2): {
  upper: number;
  middle: number;
  lower: number;
  bandwidth: number;
} => {
  const middle = calculateSMA(prices, period);
  
  // Calculate standard deviation
  const slice = prices.slice(-period);
  const variance = slice.reduce((sum, price) => sum + Math.pow(price - middle, 2), 0) / period;
  const std = Math.sqrt(variance);

  const upper = middle + (stdDev * std);
  const lower = middle - (stdDev * std);
  const bandwidth = ((upper - lower) / middle) * 100;

  return { upper, middle, lower, bandwidth };
};

// Calculate Volatility (Standard Deviation)
export const calculateVolatility = (prices: number[], period: number = 20): number => {
  if (prices.length < period) return 0;
  
  const slice = prices.slice(-period);
  const mean = slice.reduce((sum, price) => sum + price, 0) / period;
  const variance = slice.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / period;
  
  return Math.sqrt(variance);
};

// Support and Resistance Levels
export const findSupportResistance = (prices: number[], periods: number = 20): {
  support: number[];
  resistance: number[];
} => {
  const slice = prices.slice(-periods);
  const sorted = [...slice].sort((a, b) => a - b);
  
  return {
    support: [sorted[0], sorted[Math.floor(sorted.length * 0.25)]],
    resistance: [sorted[Math.floor(sorted.length * 0.75)], sorted[sorted.length - 1]],
  };
};

// Linear Regression for Price Prediction
export const predictNextPrice = (prices: number[], daysAhead: number = 1): {
  predicted: number;
  confidence: 'high' | 'medium' | 'low';
  upperBound: number;
  lowerBound: number;
} => {
  const n = prices.length;
  if (n < 10) return { predicted: prices[n - 1], confidence: 'low', upperBound: prices[n - 1], lowerBound: prices[n - 1] };

  // Linear regression
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += prices[i];
    sumXY += i * prices[i];
    sumX2 += i * i;
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // Predict future price
  const predicted = slope * (n + daysAhead - 1) + intercept;

  // Calculate R-squared for confidence
  const meanY = sumY / n;
  let ssTotal = 0, ssResidual = 0;
  
  for (let i = 0; i < n; i++) {
    const predictedY = slope * i + intercept;
    ssTotal += Math.pow(prices[i] - meanY, 2);
    ssResidual += Math.pow(prices[i] - predictedY, 2);
  }

  const rSquared = 1 - (ssResidual / ssTotal);
  const confidence = rSquared > 0.7 ? 'high' : rSquared > 0.4 ? 'medium' : 'low';

  // Calculate bounds based on volatility
  const volatility = calculateVolatility(prices);
  const upperBound = predicted + volatility * 2;
  const lowerBound = predicted - volatility * 2;

  return { predicted, confidence, upperBound, lowerBound };
};

// Momentum Indicator
export const calculateMomentum = (prices: number[], period: number = 10): number => {
  if (prices.length < period) return 0;
  return ((prices[prices.length - 1] - prices[prices.length - period]) / prices[prices.length - period]) * 100;
};

// Calculate trend direction
export const getTrend = (prices: number[]): {
  direction: 'bullish' | 'bearish' | 'sideways';
  strength: number;
} => {
  if (prices.length < 20) return { direction: 'sideways', strength: 0 };

  const sma20 = calculateSMA(prices, 20);
  const sma50 = calculateSMA(prices, 50);
  const currentPrice = prices[prices.length - 1];

  const diff = ((currentPrice - sma20) / sma20) * 100;
  const strength = Math.min(Math.abs(diff) * 10, 100);

  let direction: 'bullish' | 'bearish' | 'sideways';
  if (currentPrice > sma20 && sma20 > sma50) {
    direction = 'bullish';
  } else if (currentPrice < sma20 && sma20 < sma50) {
    direction = 'bearish';
  } else {
    direction = 'sideways';
  }

  return { direction, strength };
};

// Portfolio Diversification Score
export const calculateDiversificationScore = (holdings: any[]): {
  score: number;
  analysis: string;
  recommendations: string[];
} => {
  const sectors = new Map<string, number>();
  let totalValue = 0;

  holdings.forEach(holding => {
    const value = holding.currentValue || 0;
    totalValue += value;
    const sector = holding.sector || 'Unknown';
    sectors.set(sector, (sectors.get(sector) || 0) + value);
  });

  // Calculate Herfindahl-Hirschman Index (HHI)
  let hhi = 0;
  sectors.forEach(value => {
    const percentage = (value / totalValue) * 100;
    hhi += Math.pow(percentage, 2);
  });

  // Score: 0-100 (lower HHI = better diversification)
  const score = Math.max(0, 100 - (hhi / 100));

  let analysis = '';
  let recommendations: string[] = [];

  if (score > 80) {
    analysis = 'Excellent diversification';
  } else if (score > 60) {
    analysis = 'Good diversification';
    recommendations.push('Consider adding stocks from underrepresented sectors');
  } else if (score > 40) {
    analysis = 'Moderate diversification';
    recommendations.push('Portfolio is concentrated in few sectors');
    recommendations.push('Add stocks from different sectors to reduce risk');
  } else {
    analysis = 'Poor diversification - High risk';
    recommendations.push('⚠️ Urgently diversify across multiple sectors');
    recommendations.push('Reduce concentration in top holdings');
  }

  // Check individual stock concentration
  const sortedHoldings = [...holdings].sort((a, b) => (b.currentValue || 0) - (a.currentValue || 0));
  if (sortedHoldings.length > 0) {
    const topHoldingPercent = ((sortedHoldings[0].currentValue || 0) / totalValue) * 100;
    if (topHoldingPercent > 30) {
      recommendations.push(`⚠️ Top holding (${sortedHoldings[0].symbol}) is ${topHoldingPercent.toFixed(0)}% of portfolio`);
    }
  }

  return { score, analysis, recommendations };
};

// Risk Assessment
export const calculateRiskScore = (holding: any, volatility: number): {
  score: number;
  level: 'low' | 'medium' | 'high' | 'very high';
  factors: string[];
} => {
  let score = 50;
  const factors: string[] = [];

  // Volatility factor (0-40 points)
  const volScore = Math.min((volatility / 10) * 40, 40);
  score += volScore;
  if (volatility > 5) factors.push('High volatility');

  // Loss factor (0-30 points)
  const lossPercent = holding.gainLossPercent || 0;
  if (lossPercent < -20) {
    score += 30;
    factors.push('Significant losses');
  } else if (lossPercent < -10) {
    score += 15;
    factors.push('Moderate losses');
  }

  // Concentration risk (0-30 points)
  const holdingPercent = ((holding.currentValue || 0) / 100000) * 100; // Simplified
  if (holdingPercent > 30) {
    score += 20;
    factors.push('High portfolio concentration');
  }

  let level: 'low' | 'medium' | 'high' | 'very high';
  if (score > 75) level = 'very high';
  else if (score > 60) level = 'high';
  else if (score > 40) level = 'medium';
  else level = 'low';

  return { score: Math.min(score, 100), level, factors };
};

// Generate Buy/Hold/Sell Recommendation
export const generateRecommendation = (
  currentPrice: number,
  prediction: ReturnType<typeof predictNextPrice>,
  rsi: number,
  trend: ReturnType<typeof getTrend>,
  bollingerBands: ReturnType<typeof calculateBollingerBands>
): {
  action: 'strong buy' | 'buy' | 'hold' | 'sell' | 'strong sell';
  confidence: number;
  reasons: string[];
  targets: { stop_loss: number; target_1: number; target_2: number };
} => {
  let score = 0;
  const reasons: string[] = [];

  // Price prediction factor
  const priceChange = ((prediction.predicted - currentPrice) / currentPrice) * 100;
  if (priceChange > 5) {
    score += 2;
    reasons.push(`📈 Price expected to rise ${priceChange.toFixed(1)}%`);
  } else if (priceChange < -5) {
    score -= 2;
    reasons.push(`📉 Price expected to fall ${Math.abs(priceChange).toFixed(1)}%`);
  }

  // RSI factor
  if (rsi < 30) {
    score += 2;
    reasons.push(`💪 Oversold (RSI: ${rsi.toFixed(0)})`);
  } else if (rsi > 70) {
    score -= 2;
    reasons.push(`⚠️ Overbought (RSI: ${rsi.toFixed(0)})`);
  }

  // Trend factor
  if (trend.direction === 'bullish' && trend.strength > 60) {
    score += 2;
    reasons.push(`🚀 Strong bullish trend`);
  } else if (trend.direction === 'bearish' && trend.strength > 60) {
    score -= 2;
    reasons.push(`📉 Strong bearish trend`);
  }

  // Bollinger Bands factor
  if (currentPrice < bollingerBands.lower) {
    score += 1;
    reasons.push(`📊 Below lower Bollinger Band (potential bounce)`);
  } else if (currentPrice > bollingerBands.upper) {
    score -= 1;
    reasons.push(`📊 Above upper Bollinger Band (potential correction)`);
  }

  // Determine action
  let action: 'strong buy' | 'buy' | 'hold' | 'sell' | 'strong sell';
  if (score >= 5) action = 'strong buy';
  else if (score >= 2) action = 'buy';
  else if (score <= -5) action = 'strong sell';
  else if (score <= -2) action = 'sell';
  else action = 'hold';

  // Calculate confidence
  const confidence = prediction.confidence === 'high' ? 85 : prediction.confidence === 'medium' ? 65 : 45;

  // Calculate targets
  const volatility = calculateVolatility([currentPrice], 20);
  const targets = {
    stop_loss: currentPrice * 0.95, // 5% stop loss
    target_1: prediction.predicted * 1.05, // First target
    target_2: prediction.predicted * 1.1, // Second target
  };

  return { action, confidence, reasons, targets };
};

// Portfolio Health Score
export const calculatePortfolioHealth = (holdings: any[]): {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  insights: string[];
} => {
  let score = 0;
  const insights: string[] = [];

  // Returns factor (0-30 points)
  const totalReturn = holdings.reduce((sum, h) => sum + (h.gainLossPercent || 0), 0) / holdings.length;
  if (totalReturn > 20) {
    score += 30;
    insights.push(`✅ Excellent average return: ${totalReturn.toFixed(1)}%`);
  } else if (totalReturn > 10) {
    score += 20;
    insights.push(`✅ Good average return: ${totalReturn.toFixed(1)}%`);
  } else if (totalReturn > 0) {
    score += 10;
    insights.push(`⚠️ Modest returns: ${totalReturn.toFixed(1)}%`);
  } else {
    insights.push(`❌ Portfolio in loss: ${totalReturn.toFixed(1)}%`);
  }

  // Diversification (0-30 points)
  const divScore = calculateDiversificationScore(holdings);
  score += (divScore.score / 100) * 30;
  insights.push(`${divScore.score > 60 ? '✅' : '⚠️'} ${divScore.analysis}`);

  // Holdings count (0-20 points)
  if (holdings.length >= 10) {
    score += 20;
  } else if (holdings.length >= 5) {
    score += 10;
    insights.push(`⚠️ Consider adding more stocks (currently ${holdings.length})`);
  } else {
    insights.push(`❌ Too few holdings (${holdings.length}) - High risk`);
  }

  // Winner ratio (0-20 points)
  const winners = holdings.filter(h => (h.gainLossPercent || 0) > 0).length;
  const winnerRatio = (winners / holdings.length) * 100;
  if (winnerRatio > 70) {
    score += 20;
    insights.push(`✅ ${winnerRatio.toFixed(0)}% of stocks in profit`);
  } else if (winnerRatio > 50) {
    score += 10;
  } else {
    insights.push(`⚠️ Only ${winnerRatio.toFixed(0)}% of stocks profitable`);
  }

  // Determine grade
  let grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  if (score >= 90) grade = 'A+';
  else if (score >= 80) grade = 'A';
  else if (score >= 70) grade = 'B';
  else if (score >= 60) grade = 'C';
  else if (score >= 50) grade = 'D';
  else grade = 'F';

  return { score, grade, insights };
};
