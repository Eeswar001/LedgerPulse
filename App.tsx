import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LedgerProvider } from './src/context/LedgerContext';
import { AppNavigator } from './src/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <LedgerProvider>
        <StatusBar style="auto" />
        <AppNavigator />
      </LedgerProvider>
    </SafeAreaProvider>
  );
}
