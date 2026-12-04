import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { useLedger } from '../context/LedgerContext';
import { StatusHeader } from '../components/StatusHeader';

export const OfflineSyncScreen: React.FC = () => {
  const { isOffline, setIsOffline, outboxQueue, syncOutboxNow } = useLedger();

  const pendingCount = outboxQueue.filter((i) => i.status === 'queued').length;

  const handleSync = () => {
    const count = syncOutboxNow();
    if (count === 0) {
      Alert.alert('All Synced', 'No pending items in the SQLite outbox.');
      return;
    }
    Alert.alert(
      'SQLite Outbox Reconciled',
      `Synced ${count} queued transactions with UUIDv4 idempotency keys to PostgreSQL.`
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusHeader subtitle="Offline SQLite Outbox & Sync" />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Airplane / Offline Mode Toggle Card */}
        <View
          style={[
            styles.modeCard,
            isOffline ? styles.modeOffline : styles.modeOnline,
          ]}
        >
          <View style={styles.modeInfo}>
            <View style={styles.modeTitleRow}>
              <Ionicons
                name={isOffline ? 'airplane' : 'cloud-done'}
                size={18}
                color={isOffline ? '#B45309' : '#047857'}
              />
              <Text
                style={[
                  styles.modeTitle,
                  { color: isOffline ? '#92400E' : '#065F46' },
                ]}
              >
                {isOffline
                  ? 'Offline Mode • Queued in SQLite'
                  : 'Online • Auto-Sync Active'}
              </Text>
            </View>
            <Text style={styles.modeDesc}>
              Toggle to simulate UPI network timeouts & airplane-mode logging.
            </Text>
          </View>
          <Switch
            value={isOffline}
            onValueChange={setIsOffline}
            trackColor={{ false: '#A7F3D0', true: '#FCD34D' }}
            thumbColor={isOffline ? COLORS.amber : COLORS.emerald}
            accessibilityLabel="Simulate offline mode"
          />
        </View>

        {/* Outbox Queue Header */}
        <View style={styles.queueHeader}>
          <Text style={styles.sectionTitle}>
            Outbox Sync Queue ({pendingCount} Pending)
          </Text>
          <Text style={styles.idempLabel}>UUIDv4 Idempotent</Text>
        </View>

        <View style={styles.list}>
          {outboxQueue.map((item) => {
            const isQueued = item.status === 'queued';
            const isIncome = item.type === 'income';
            return (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text
                    style={[
                      styles.itemAmount,
                      { color: isIncome ? COLORS.emerald : COLORS.textPrimary },
                    ]}
                  >
                    {formatINR(isIncome ? item.amount : -item.amount, true)}
                  </Text>
                </View>

                <Text style={styles.uuidText}>UUID: {item.uuid}</Text>

                <View style={styles.itemBottom}>
                  <Text style={styles.itemMeta}>
                    {item.tier.toUpperCase()} • {item.paymentMethod} •{' '}
                    {item.createdAt}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      isQueued ? styles.badgeQueued : styles.badgeSynced,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: isQueued ? '#B45309' : '#065F46' },
                      ]}
                    >
                      {isQueued ? 'Queued' : 'Synced'}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        <TouchableOpacity
          style={[
            styles.syncBtn,
            pendingCount === 0 && { backgroundColor: COLORS.emerald },
          ]}
          onPress={handleSync}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={pendingCount > 0 ? `Sync ${pendingCount} pending outbox items now` : 'All records reconciled'}
        >
          <Ionicons name="sync" size={18} color={COLORS.textInverse} />
          <Text style={styles.syncBtnText}>
            {pendingCount > 0
              ? `Sync Now (${pendingCount} Pending)`
              : 'All Records Reconciled'}
          </Text>
        </TouchableOpacity>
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
    gap: 14,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
  },
  modeOffline: {
    backgroundColor: COLORS.amberLight,
    borderColor: '#FDE68A',
  },
  modeOnline: {
    backgroundColor: COLORS.emeraldLight,
    borderColor: '#A7F3D0',
  },
  modeInfo: {
    flex: 1,
  },
  modeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modeTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  modeDesc: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  queueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  idempLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  list: {
    gap: 10,
  },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  itemAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  uuidText: {
    marginTop: 4,
    fontSize: 11,
    fontFamily: 'Courier',
    color: COLORS.textMuted,
  },
  itemBottom: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeQueued: {
    backgroundColor: COLORS.amberLight,
  },
  badgeSynced: {
    backgroundColor: COLORS.emeraldLight,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  syncBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.elevated,
  },
  syncBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
});
