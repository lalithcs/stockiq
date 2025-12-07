import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import WatchlistScreen from '../(tabs)/watchlist';
import StockDetailScreen from '../screens/StockDetailScreen';

export type WatchlistStackParamList = {
  WatchlistMain: undefined;
  StockDetail: { symbol: string; companyName: string };
};

const Stack = createNativeStackNavigator<WatchlistStackParamList>();

export default function WatchlistStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="WatchlistMain" 
        component={WatchlistScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="StockDetail" 
        component={StockDetailScreen}
        options={({ route }) => ({
          title: route.params.companyName,
          headerStyle: {
            backgroundColor: '#667eea',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        })}
      />
    </Stack.Navigator>
  );
}
