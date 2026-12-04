import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { MainTabParamList, RootStackParamList, Tier } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';
import { StatusHeader } from '../components/StatusHeader';
import { TierSwitcher } from '../components/TierSwitcher';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export const HomeDashboardScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const {
    activeTier,
    setActiveTier,
    personalNetBalance,
    personalIncome,
    personalExpense,
    transactions,
    teenRequests,
    forecastData,
    safetyBuffer,
    budgets,
    savingsGoals,
    insights,
  } = useLedger();

  const handleSelectTier = (tier: Tier) => {
    setActiveTier(tier);
    if (tier === 'family') {
      navigation.navigate('FamilyGate');
    } else if (tier === 'msme') {
      navigation.navigate('MsmeCashFlow');
    }
  };

  const personalTxs = transactions.filter((t) => t.tier === 'personal');
  const pendingTeenReqs = teenRequests.filter((r) => r.status === 'pending');
  const pendingTeenTotal = pendingTeenReqs.reduce((s, r) => s + r.amount, 0);
  const lowestForecast = forecastData.reduce(
    (min, pt) => (pt.balance < min.balance ? pt : min),
    forecastData[0] ?? { day: 1, balance: 0 }
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusHeader
        subtitle="3-Tier Unified Ledger"
        onPressGuard={() => navigation.navigate('Guard')}
      />

      <TierSwitcher activeTier="personal" onSelectTier={handleSelectTier} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Net Balance Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceTopRow}>
            <Text style={styles.balanceLabel}>Personal Checking Account</Text>
            <View style={styles.bufferPill}>
              <Ionicons name="shield-checkmark" size={12} color="#6EE7B7" />
              <Text style={styles.bufferText}>
                Buffer {formatINR(safetyBuffer)}
              </Text>
            </View>
          </View>

          <Text style={styles.balanceAmount}>{formatINR(personalNetBalance)}</Text>

          <View style={styles.creditDebitRow}>
            <Text style={styles.creditText}>
              Credit: {formatINR(personalIncome, true)}
            </Text>
            <Text style={styles.debitText}>
              Debit: {formatINR(-personalExpense, true)}
            </Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionBtnPrimary}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Log', { presetTier: 'personal' })}
              accessibilityRole="button"
              accessibilityLabel="Log new personal entry"
            >
              <Ionicons name="add-circle" size={16} color={COLORS.navy} />
              <Text style={styles.actionBtnPrimaryText}>+ Log Entry</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtnSecondary}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Log', { presetTier: activeTier })}
              accessibilityRole="button"
              accessibilityLabel="Scan UPI QR code"
            >
              <Ionicons name="qr-code-outline" size={15} color={COLORS.textInverse} />
              <Text style={styles.actionBtnSecondaryText}>Scan UPI</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtnSecondary}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Forecast')}
              accessibilityRole="button"
              accessibilityLabel="Open 30-day cash flow forecast"
            >
              <Ionicons name="trending-up" size={15} color={COLORS.textInverse} />
              <Text style={styles.actionBtnSecondaryText}>Forecast</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick 1-Tap Tier Jump Cards */}
        <View style={styles.quickTierRow}>
          <TouchableOpacity
            style={styles.quickTierCard}
            activeOpacity={0.85}
            onPress={() => {
              setActiveTier('family');
              navigation.navigate('FamilyGate');
            }}
            accessibilityRole="button"
            accessibilityLabel="Open Family Teen Spend Gate"
          >
            <View style={[styles.quickTierIcon, { backgroundColor: COLORS.violetLight }]}>
              <Ionicons name="people" size={18} color={COLORS.violet} />
            </View>
            <Text style={styles.quickTierTitle}>Teen Spend Gate</Text>
            <Text style={styles.quickTierSub}>
              {pendingTeenReqs.length > 0
                ? `${pendingTeenReqs.length} pending • ${formatINR(pendingTeenTotal)}`
                : 'No pending requests'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickTierCard}
            activeOpacity={0.85}
            onPress={() => {
              setActiveTier('msme');
              navigation.navigate('MsmeCashFlow');
            }}
            accessibilityRole="button"
            accessibilityLabel="Open MSME Khata cash flow"
          >
            <View style={[styles.quickTierIcon, { backgroundColor: '#CCFBF1' }]}>
              <Ionicons name="storefront" size={18} color={COLORS.msmeAccent} />
            </View>
            <Text style={styles.quickTierTitle}>MSME Khata</Text>
            <Text style={styles.quickTierSub}>
              {lowestForecast.balance < safetyBuffer
                ? `Day-${lowestForecast.day} alert active`
                : 'Buffer healthy'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Budgets, Goals & Live Insights Card */}
        <TouchableOpacity
          style={styles.insightBanner}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('BudgetsGoals')}
          accessibilityRole="button"
          accessibilityLabel="Open Budgets, Goals and Insights"
        >
          <View style={styles.insightIconBox}>
            <Ionicons name="pie-chart" size={18} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.insightBannerTitle}>
              {insights[0]?.title ?? 'Budgets, Goals & Insights'}
            </Text>
            <Text style={styles.insightBannerSub} numberOfLines={2}>
              {insights[0]?.detail ??
                `${budgets.length} budgets • ${savingsGoals.length} savings goals`}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        {/* ML Auto-Tagged Transactions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Personal Transactions ({personalTxs.length})
          </Text>
          <View style={styles.mlBadge}>
            <Ionicons name="sparkles" size={11} color={COLORS.violet} />
            <Text style={styles.mlBadgeText}>TF-IDF + Regex</Text>
          </View>
        </View>

        <View style={styles.txList}>
          {personalTxs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No personal transactions yet</Text>
              <Text style={styles.emptySub}>
                Tap "+ Log Entry" above to record your first UPI, Cash, or Credit entry.
              </Text>
            </View>
          ) : null}
          {personalTxs.map((tx) => {
            const isIncome = tx.type === 'income';
            return (
              <View key={tx.id} style={styles.txCard}>
                <View
                  style={[
                    styles.txIcon,
                    {
                      backgroundColor: isIncome
                        ? COLORS.emeraldLight
                        : COLORS.surfaceMuted,
                    },
                  ]}
                >
                  <Ionicons
                    name={isIncome ? 'arrow-down' : 'arrow-up'}
                    size={17}
                    color={isIncome ? COLORS.emerald : COLORS.textPrimary}
                  />
                </View>

                <View style={styles.txInfo}>
                  <Text style={styles.txMerchant}>{tx.merchant}</Text>
                  <View style={styles.txMetaRow}>
                    <Text style={styles.txCategory}>{tx.category}</Text>
                    <Text style={styles.txDot}>•</Text>
                    <Text style={styles.txConfidence}>{tx.mlConfidence}% ML</Text>
                  </View>
                </View>

                <View style={styles.txRight}>
                  <Text
                    style={[
                      styles.txAmount,
                      { color: isIncome ? COLORS.emerald : COLORS.textPrimary },
                    ]}
                  >
                    {formatINR(isIncome ? tx.amount : -tx.amount, true)}
                  </Text>
                  <Text style={styles.txTime}>{tx.timestamp}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  balanceCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    ...SHADOWS.elevated,
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  bufferPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  bufferText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  balanceAmount: {
    marginTop: 8,
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: -0.8,
  },
  creditDebitRow: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 14,
  },
  creditText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  debitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FCA5A5',
  },
  actionRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
  },
  actionBtnPrimary: {
    flex: 1.15,
    backgroundColor: '#34D399',
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy,
  },
  actionBtnSecondary: {
    flex: 1,
    backgroundColor: COLORS.navyMid,
    borderRadius: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionBtnSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  quickTierRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  quickTierCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  quickTierIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickTierTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  quickTierSub: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  mlBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.violetLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mlBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.violet,
  },
  txList: {
    gap: 10,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txInfo: {
    flex: 1,
  },
  txMerchant: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  txMetaRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  txCategory: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  txDot: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  txConfidence: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.violet,
  },
  txRight: {
    alignItems: 'flex-end',
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  txTime: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySub: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  insightBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 16,
    ...SHADOWS.card,
  },
  insightIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  insightBannerSub: {
    marginTop: 2,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
});
