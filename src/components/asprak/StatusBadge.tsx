import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { SessionStatus } from '../../types/attendance';

type StatusBadgeProps = {
  status: SessionStatus;
  size?: 'sm' | 'md';
};

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const { colors } = useTheme();

  const config =
    status === 'open'
      ? {
          label: 'Dibuka',
          bg: colors.success,
          text: colors.successInk,
          dot: colors.successInk,
        }
      : status === 'upcoming'
        ? {
            label: 'Belum Dibuka',
            bg: colors.warningBg,
            text: colors.warningInk,
            dot: colors.warningInk,
          }
        : {
            label: 'Ditutup',
            bg: colors.cardAlt,
            text: colors.muted,
            dot: colors.muted,
          };

  return (
    <View
      style={[
        styles.badge,
        size === 'sm' ? styles.badgeSm : styles.badgeMd,
        { backgroundColor: config.bg, borderColor: config.bg },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: config.dot }]} />
      <Text
        style={[
          styles.label,
          size === 'sm' ? styles.labelSm : styles.labelMd,
          { color: config.text },
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeMd: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  label: {
    fontWeight: '600',
  },
  labelSm: {
    fontSize: 11,
  },
  labelMd: {
    fontSize: 12,
  },
});
