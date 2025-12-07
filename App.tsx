import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useEffect } from 'react';
import HomeStack from './app/navigation/HomeStack';
import WatchlistStack from './app/navigation/WatchlistStack';
import MarketScreen from './app/(tabs)/market';
import AlertsScreen from './app/(tabs)/alerts';
import ProfileStack from './app/navigation/ProfileStack';
import RateLimitBanner from './components/RateLimitBanner';
import { initDatabase } from './services/database';
import { loadPrebuiltStockData } from './services/stockDatabase';

const Tab = createBottomTabNavigator();

export default function App() {
  useEffect(() => {
    // Initialize database and load stock data on first launch
    const initializeApp = async () => {
      initDatabase();
      
      // Wait a bit for database to be ready
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Load pre-built stock data
      const loaded = loadPrebuiltStockData();
      if (loaded > 0) {
        console.log(`🎉 ${loaded} stocks loaded with sectors!`);
      } else {
        console.log('⚠️ No stock data loaded - may already exist in database');
      }
    };
    
    initializeApp();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <RateLimitBanner />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ focused, color, size }) => {
              let iconName: keyof typeof Ionicons.glyphMap;

              if (route.name === 'Home') {
                iconName = focused ? 'home' : 'home-outline';
              } else if (route.name === 'Market') {
                iconName = focused ? 'trending-up' : 'trending-up-outline';
              } else if (route.name === 'Watchlist') {
                iconName = focused ? 'star' : 'star-outline';
              } else if (route.name === 'Alerts') {
                iconName = focused ? 'notifications' : 'notifications-outline';
              } else if (route.name === 'Profile') {
                iconName = focused ? 'person' : 'person-outline';
              } else {
                iconName = 'help-outline';
              }

              return <Ionicons name={iconName} size={size} color={color} />;
            },
            tabBarActiveTintColor: '#667eea',
            tabBarInactiveTintColor: '#999',
            tabBarStyle: {
              backgroundColor: '#fff',
              borderTopWidth: 1,
              borderTopColor: '#f0f0f0',
              paddingBottom: 5,
              paddingTop: 5,
              height: 60,
            },
            headerShown: false,
          })}
        >
          <Tab.Screen name="Home" component={HomeStack} />
          <Tab.Screen name="Market" component={MarketScreen} />
          <Tab.Screen name="Watchlist" component={WatchlistStack} />
          <Tab.Screen name="Alerts" component={AlertsScreen} />
          <Tab.Screen name="Profile" component={ProfileStack} />
        </Tab.Navigator>
      </NavigationContainer>
    </View>
  );
}
