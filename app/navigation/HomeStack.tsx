import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../(tabs)/index';
import StockDetailScreen from '../screens/StockDetailScreen';
import AdvancedAnalyticsScreen from '../screens/AdvancedAnalyticsScreen';
import InvestmentPlannerScreen from '../screens/InvestmentPlannerScreen';
import PortfolioScreen from '../screens/PortfolioScreen';

export type HomeStackParamList = {
  HomeMain: undefined;
  StockDetail: { symbol: string; companyName: string };
  AdvancedAnalytics: undefined;
  InvestmentPlanner: undefined;
  Portfolio: undefined;
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

export default function HomeStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="HomeMain" 
        component={HomeScreen}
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
      <Stack.Screen 
        name="AdvancedAnalytics" 
        component={AdvancedAnalyticsScreen}
        options={{
          title: 'Advanced Analytics',
          headerStyle: {
            backgroundColor: '#667eea',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      />
      <Stack.Screen 
        name="InvestmentPlanner" 
        component={InvestmentPlannerScreen}
        options={{
          title: 'Investment Planner',
          headerStyle: {
            backgroundColor: '#667eea',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      />
      <Stack.Screen 
        name="Portfolio" 
        component={PortfolioScreen}
        options={{
          title: 'My Portfolio',
          headerStyle: {
            backgroundColor: '#667eea',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      />
    </Stack.Navigator>
  );
}
