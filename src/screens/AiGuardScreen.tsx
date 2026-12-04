import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { RootStackParamList } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';
import { StatusHeader } from '../components/StatusHeader';

export const AiGuardScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { anomalies, transactions, resolveAnomaly } = useLedger();

  const protectedAmount = anomalies
    .filter((a) => a.status === 'blocked' || a.status === 'flagged' || a.status === 'pending')
    .reduce((sum, a) => (a.kind === 'duplicate_hash' ? sum + a.amount : sum), 0);

  const cleanCount = Math.max(0, transactions.length - anomalies.length);
  const cleanPct =
    transactions.length > 0
      ? ((cleanCount / transactions.length) * 100).toFixed(1)
      : '100.0';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusHeader subtitle="AI Guard & ML Anomaly Trap" />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.shieldBox}>
              <Ionicons name="shield-checkmark" size={22} color="#34D399" />
            </View>
            <View style={styles.heroText}>
              <Text style={styles.heroTitle}>AI Guard Active</Text>
              <Text style={styles.heroSub}>
                5-min duplicate hash + Isolation Forest scoring
              </Text>
            </View>
            <View style={styles.protectedBadge}>
              <Text style={styles.protectedText}>
                Protected • {formatINR(protectedAmount)}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.pipelineBtn}
            onPress={() => navigation.navigate('MlPipeline')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Inspect Live 3-Model ML Pipeline"
          >
            <Ionicons name="analytics-outline" size={15} color={COLORS.navy} />
            <Text style={styles.pipelineBtnText}>
              Inspect Live 3-Model ML Pipeline
            </Text>
            <Ionicons name="arrow-forward" size={14} color={COLORS.navy} />
          </TouchableOpacity>
        </View>

        {anomalies.length === 0 ? (
          <View style={styles.recentCard}>
            <Text style={styles.recentTitle}>All Clear</Text>
            <Text style={styles.recentMeta}>
              No duplicate bills or Isolation Forest anomalies detected yet.
            </Text>
          </View>
        ) : null}

        {anomalies.map((alert) => {
          const isDup = alert.kind === 'duplicate_hash';
          const resolved = alert.status !== 'pending';
          return (
            <View
              key={alert.id}
              style={[
                styles.alertCard,
                isDup ? styles.dupBorder : styles.isoBorder,
              ]}
            >
              <View style={styles.alertHeader}>
                <View
                  style={[
                    styles.kindBadge,
                    {
                      backgroundColor: isDup
                        ? COLORS.amberLight
                        : COLORS.roseLight,
                    },
                  ]}
                >
                  <Ionicons
                    name={isDup ? 'copy-outline' : 'warning-outline'}
                    size={13}
                    color={isDup ? '#B45309' : COLORS.rose}
                  />
                  <Text
                    style={[
                      styles.kindText,
                      { color: isDup ? '#B45309' : COLORS.rose },
                    ]}
                  >
                    {alert.title}
                  </Text>
                </View>
                <Text style={styles.timeText}>{alert.timestamp}</Text>
              </View>

              <Text style={styles.alertAmount}>
                {formatINR(alert.amount)} — {alert.merchant}
              </Text>
              <Text style={styles.alertReason}>{alert.reason}</Text>

              {resolved ? (
                <View style={styles.resolvedPill}>
                  <Ionicons name="checkmark-circle" size={14} color={COLORS.emerald} />
                  <Text style={styles.resolvedText}>
                    Status: {alert.status.toUpperCase()}
                  </Text>
                </View>
              ) : isDup ? (
                <View style={styles.btnRow}>
                  <TouchableOpacity
                    style={styles.primaryAction}
                    onPress={() => resolveAnomaly(alert.id, 'blocked')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Block duplicate ${alert.merchant}`}
                  >
                    <Text style={styles.primaryActionText}>Block Duplicate</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryAction}
                    onPress={() => resolveAnomaly(alert.id, 'overridden')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Override duplicate check for ${alert.merchant}`}
                  >
                    <Text style={styles.secondaryActionText}>
                      Override (1-Tap)
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.btnRow}>
                  <TouchableOpacity
                    style={styles.secondaryAction}
                    onPress={() => resolveAnomaly(alert.id, 'confirmed')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Confirm legitimate transaction ${alert.merchant}`}
                  >
                    <Text style={styles.secondaryActionText}>Confirm Legit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.dangerAction}
                    onPress={() => resolveAnomaly(alert.id, 'flagged')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Flag fraud for ${alert.merchant}`}
                  >
                    <Text style={styles.primaryActionText}>Flag Fraud</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}

        <View style={styles.recentCard}>
          <Text style={styles.recentTitle}>Ledger Scan Summary</Text>
          <Text style={styles.recentMeta}>
            {transactions.length} transactions scanned • {anomalies.length} alerts • {cleanPct}% clean score
          </Text>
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
  container: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  heroCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 15,
    ...SHADOWS.elevated,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shieldBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.navyMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  heroSub: {
    marginTop: 2,
    fontSize: 11,
    color: '#94A3B8',
  },
  protectedBadge: {
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  protectedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  pipelineBtn: {
    marginTop: 12,
    backgroundColor: '#34D399',
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pipelineBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy,
  },
  alertCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1.5,
    ...SHADOWS.card,
  },
  dupBorder: {
    borderColor: '#FDE68A',
  },
  isoBorder: {
    borderColor: '#FECACA',
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kindBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kindText: {
    fontSize: 11,
    fontWeight: '800',
  },
  timeText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  alertAmount: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  alertReason: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  btnRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
  },
  primaryAction: {
    flex: 1,
    backgroundColor: COLORS.navy,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  dangerAction: {
    flex: 1,
    backgroundColor: COLORS.rose,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  secondaryAction: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  resolvedPill: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emeraldLight,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  resolvedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  recentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recentTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  recentMeta: {
    marginTop: 3,
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
