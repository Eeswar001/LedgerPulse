import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';
import { MainTabParamList, RootStackParamList } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';

import { WelcomeScreen } from '../screens/WelcomeScreen';
import { AuthScreen } from '../screens/AuthScreen';
import { WorkspaceSetupScreen } from '../screens/WorkspaceSetupScreen';
import { HomeDashboardScreen } from '../screens/HomeDashboardScreen';
import { QuickLogScreen } from '../screens/QuickLogScreen';
import { FamilyGateScreen } from '../screens/FamilyGateScreen';
import { MsmeCashFlowScreen } from '../screens/MsmeCashFlowScreen';
import { ForecastScreen } from '../screens/ForecastScreen';
import { AiGuardScreen } from '../screens/AiGuardScreen';
import { OfflineSyncScreen } from '../screens/OfflineSyncScreen';
import { ReportsSettingsScreen } from '../screens/ReportsSettingsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MlPipelineScreen } from '../screens/MlPipelineScreen';
import { BudgetsGoalsScreen } from '../screens/BudgetsGoalsScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const MainTabs: React.FC = () => {
  const { outboxQueue, anomalies } = useLedger();
  const pendingOutbox = outboxQueue.filter((i) => i.status === 'queued').length;
  const pendingAnomalies = anomalies.filter((a) => a.status === 'pending').length;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Log') {
            iconName = focused ? 'add-circle' : 'add-circle-outline';
          } else if (route.name === 'Guard') {
            iconName = focused ? 'shield-checkmark' : 'shield-checkmark-outline';
          } else if (route.name === 'Offline') {
            iconName = focused ? 'cloud-offline' : 'cloud-offline-outline';
          } else if (route.name === 'Reports') {
            iconName = focused ? 'document-text' : 'document-text-outline';
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeDashboardScreen} />
      <Tab.Screen
        name="Log"
        component={QuickLogScreen}
        options={{ tabBarLabel: 'Log / UPI' }}
      />
      <Tab.Screen
        name="Guard"
        component={AiGuardScreen}
        options={{
          tabBarLabel: 'AI Guard',
          tabBarBadge: pendingAnomalies > 0 ? pendingAnomalies : undefined,
        }}
      />
      <Tab.Screen
        name="Offline"
        component={OfflineSyncScreen}
        options={{
          tabBarLabel: 'Outbox',
          tabBarBadge: pendingOutbox > 0 ? pendingOutbox : undefined,
        }}
      />
      <Tab.Screen name="Reports" component={ReportsSettingsScreen} />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  const { authReady, userProfile } = useLedger();

  if (!authReady) {
    return (
      <View style={styles.splash}>
        <View style={styles.logoBox}>
          <Ionicons name="pulse" size={32} color="#34D399" />
        </View>
        <ActivityIndicator size="small" color="#34D399" style={{ marginTop: 14 }} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={userProfile ? 'MainTabs' : 'Welcome'}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Auth" component={AuthScreen} />
        <Stack.Screen name="WorkspaceSetup" component={WorkspaceSetupScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="FamilyGate" component={FamilyGateScreen} />
        <Stack.Screen name="MsmeCashFlow" component={MsmeCashFlowScreen} />
        <Stack.Screen name="Forecast" component={ForecastScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="MlPipeline" component={MlPipelineScreen} />
        <Stack.Screen name="BudgetsGoals" component={BudgetsGoalsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.navyMid,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
