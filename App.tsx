// App.tsx — Root entry point

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { HouseholdProvider } from './src/context/HouseholdContext';
import AuthScreen from './src/screens/auth/AuthScreen';
import { LoadingScreen } from './src/components';
import MainNavigator from './src/navigation/MainNavigator';
import HouseholdSetupScreen from './src/screens/household/HouseholdSetupScreen';

const Stack = createNativeStackNavigator();

function RootNavigator() {
  const { isAuthenticated, isLoading, appUser } = useAuth();

  if (isLoading) return <LoadingScreen message="Loading…" />;
  if (!isAuthenticated) return <AuthScreen />;

  // User is authenticated but hasn't joined/created a household
  if (!appUser?.householdId) return <HouseholdSetupScreen />;

  // Fully set up — show main app
  return <MainNavigator />;
}

export default function App() {
  return (
    <AuthProvider>
      <HouseholdProvider>
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
      </HouseholdProvider>
    </AuthProvider>
  );
}
