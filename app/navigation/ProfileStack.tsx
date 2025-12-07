import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ProfileScreen from '../(tabs)/profile';
import AdvancedAnalyticsScreen from '../screens/AdvancedAnalyticsScreen';
import InvestmentPlannerScreen from '../screens/InvestmentPlannerScreen';

export type ProfileStackParamList = {
  ProfileMain: undefined;
  Analytics: undefined;
  InvestmentPlanner: undefined;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export default function ProfileStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="ProfileMain" 
        component={ProfileScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Analytics" 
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
    </Stack.Navigator>
  );
}
