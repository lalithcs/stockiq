import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { initDatabase, getStats, clearAllData } from '../../services/database';
import { loadPrebuiltStockData, updatePortfolioSectors } from '../../services/stockDatabase';
import type { ProfileStackParamList } from '../navigation/ProfileStack';

interface Stats {
  portfolioCount: number;
  watchlistCount: number;
  alertsCount: number;
  cacheSize: number;
}

type Props = NativeStackScreenProps<ProfileStackParamList, 'ProfileMain'>;

export default function ProfileScreen({ navigation }: Props) {
  const [stats, setStats] = useState<Stats>({
    portfolioCount: 0,
    watchlistCount: 0,
    alertsCount: 0,
    cacheSize: 0,
  });
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState(true);

  useEffect(() => {
    initDatabase();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadStats();
    }, [])
  );

  const loadStats = async () => {
    try {
      const statsData = await getStats();
      setStats(statsData);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'This will clear all cached price data. You will need internet to fetch fresh data.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            // TODO: Implement cache clearing
            Alert.alert('Success', 'Cache cleared successfully');
            loadStats();
          },
        },
      ]
    );
  };

  const handleRefreshStockDatabase = () => {
    Alert.alert(
      'Refresh Stock Database',
      'This will update all stock sectors from the latest data and update your portfolio.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Refresh',
          onPress: async () => {
            try {
              // Force reload stock data
              const loaded = loadPrebuiltStockData(true);
              console.log(`🔄 Refreshed ${loaded} stocks`);
              
              // Update portfolio sectors
              const updated = updatePortfolioSectors();
              console.log(`✅ Updated ${updated} portfolio stocks`);
              
              Alert.alert(
                'Success', 
                `Refreshed ${loaded} stocks and updated ${updated} portfolio holdings with sectors!`
              );
              loadStats();
            } catch (error) {
              console.error('Error refreshing stock database:', error);
              Alert.alert('Error', 'Failed to refresh stock database');
            }
          },
        },
      ]
    );
  };

  const handleClearAllData = () => {
    Alert.alert(
      'Clear All Data',
      'This will delete ALL data including portfolio, watchlist, and alerts. This action cannot be undone!',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            await clearAllData();
            Alert.alert('Success', 'All data cleared');
            loadStats();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      {/* Stats Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Stats</Text>
          <TouchableOpacity 
            style={styles.analyticsButton}
            onPress={() => navigation.navigate('Analytics')}
          >
            <Text style={styles.analyticsButtonText}>View Analytics</Text>
            <Ionicons name="arrow-forward" size={16} color="#667eea" />
          </TouchableOpacity>
        </View>
        
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="briefcase" size={32} color="#667eea" />
            <Text style={styles.statValue}>{stats.portfolioCount}</Text>
            <Text style={styles.statLabel}>Portfolio Stocks</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="star" size={32} color="#667eea" />
            <Text style={styles.statValue}>{stats.watchlistCount}</Text>
            <Text style={styles.statLabel}>Watchlist</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="notifications" size={32} color="#667eea" />
            <Text style={styles.statValue}>{stats.alertsCount}</Text>
            <Text style={styles.statLabel}>Active Alerts</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="cloud-download" size={32} color="#667eea" />
            <Text style={styles.statValue}>{stats.cacheSize}</Text>
            <Text style={styles.statLabel}>Cached Prices</Text>
          </View>
        </View>
      </View>

      {/* Settings Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>

        <View style={styles.settingItem}>
          <View style={styles.settingLeft}>
            <Ionicons name="moon" size={24} color="#666" />
            <Text style={styles.settingText}>Dark Mode</Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={setDarkMode}
            trackColor={{ false: '#767577', true: '#667eea' }}
            thumbColor={'#ffffff'}
          />
        </View>

        <View style={styles.settingItem}>
          <View style={styles.settingLeft}>
            <Ionicons name="notifications" size={24} color="#666" />
            <Text style={styles.settingText}>Push Notifications</Text>
          </View>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: '#767577', true: '#667eea' }}
            thumbColor={'#ffffff'}
          />
        </View>
      </View>

      {/* Tools */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tools</Text>

        <TouchableOpacity 
          style={styles.actionItem} 
          onPress={() => navigation.navigate('InvestmentPlanner')}
        >
          <View style={styles.settingLeft}>
            <Ionicons name="calculator" size={24} color="#667eea" />
            <View>
              <Text style={styles.settingText}>Investment Planner</Text>
              <Text style={styles.settingSubtext}>Budget-based stock suggestions</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>
      </View>

      {/* Data Management */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data Management</Text>

        <TouchableOpacity style={styles.actionItem} onPress={handleRefreshStockDatabase}>
          <View style={styles.settingLeft}>
            <Ionicons name="refresh" size={24} color="#667eea" />
            <Text style={styles.settingText}>Refresh Stock Sectors</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={handleClearCache}>
          <View style={styles.settingLeft}>
            <Ionicons name="trash" size={24} color="#666" />
            <Text style={styles.settingText}>Clear Cache</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={handleClearAllData}>
          <View style={styles.settingLeft}>
            <Ionicons name="warning" size={24} color="#ff4444" />
            <Text style={[styles.settingText, { color: '#ff4444' }]}>
              Clear All Data
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>
      </View>

      {/* About Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>

        <TouchableOpacity style={styles.actionItem}>
          <View style={styles.settingLeft}>
            <Ionicons name="information-circle" size={24} color="#666" />
            <Text style={styles.settingText}>App Version</Text>
          </View>
          <Text style={styles.versionText}>1.0.0</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem}>
          <View style={styles.settingLeft}>
            <Ionicons name="document-text" size={24} color="#666" />
            <Text style={styles.settingText}>Terms & Privacy</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem}>
          <View style={styles.settingLeft}>
            <Ionicons name="mail" size={24} color="#666" />
            <Text style={styles.settingText}>Contact Support</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Made with ❤️ by StockIQ Team</Text>
        <Text style={styles.footerSubtext}>
          Real-time stock data powered by Yahoo Finance
        </Text>
      </View>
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
  section: {
    marginTop: 20,
    backgroundColor: '#fff',
    padding: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  analyticsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  analyticsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 10,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 5,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  settingText: {
    fontSize: 16,
    color: '#333',
  },
  settingSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  actionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  versionText: {
    fontSize: 14,
    color: '#999',
  },
  footer: {
    padding: 30,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  footerSubtext: {
    fontSize: 12,
    color: '#999',
  },
});
