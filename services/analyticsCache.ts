import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_KEY = 'analytics_cache';
const CACHE_DURATION = 3600000; // 1 hour in milliseconds

interface CachedAnalysis {
  timestamp: number;
  data: any;
}

export const saveAnalyticsCache = async (symbol: string, data: any): Promise<void> => {
  try {
    const cache = await getAnalyticsCache();
    cache[symbol] = {
      timestamp: Date.now(),
      data,
    };
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    console.error('Error saving analytics cache:', error);
  }
};

export const getAnalyticsCache = async (): Promise<Record<string, CachedAnalysis>> => {
  try {
    const cached = await AsyncStorage.getItem(CACHE_KEY);
    return cached ? JSON.parse(cached) : {};
  } catch (error) {
    console.error('Error reading analytics cache:', error);
    return {};
  }
};

export const getCachedAnalysis = async (symbol: string): Promise<any | null> => {
  try {
    const cache = await getAnalyticsCache();
    const cached = cache[symbol];
    
    if (!cached) return null;
    
    // Check if cache is still valid
    const age = Date.now() - cached.timestamp;
    if (age > CACHE_DURATION) {
      return null; // Cache expired
    }
    
    return cached.data;
  } catch (error) {
    console.error('Error getting cached analysis:', error);
    return null;
  }
};

export const clearAnalyticsCache = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(CACHE_KEY);
  } catch (error) {
    console.error('Error clearing analytics cache:', error);
  }
};
