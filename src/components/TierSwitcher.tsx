import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';
import { Tier } from '../types/ledger';

interface TierSwitcherProps {
  activeTier: Tier;
  onSelectTier: (tier: Tier) => void;
}

const TIERS: { key: Tier; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'personal', label: 'Personal', icon: 'person-outline' },
  { key: 'family', label: 'Family', icon: 'people-outline' },
  { key: 'msme', label: 'MSME', icon: 'storefront-outline' },
];

export const TierSwitcher: React.FC<TierSwitcherProps> = ({
  activeTier,
  onSelectTier,
}) => {
  return (
    <View style={styles.wrapper}>
      {TIERS.map((tier) => {
        const isActive = tier.key === activeTier;
        return (
          <TouchableOpacity
            key={tier.key}
            style={[styles.tab, isActive && styles.tabActive]}
            onPress={() => onSelectTier(tier.key)}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityLabel={`${tier.label} ledger`}
            accessibilityState={{ selected: isActive }}
          >
            <Ionicons
              name={tier.icon}
              size={15}
              color={isActive ? COLORS.textInverse : COLORS.textSecondary}
            />
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tier.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 4,
    marginHorizontal: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: COLORS.navy,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  labelActive: {
    color: COLORS.textInverse,
  },
});
