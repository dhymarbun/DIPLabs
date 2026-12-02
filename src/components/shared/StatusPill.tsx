import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';

export type PillTone = 'neutral' | 'success' | 'warning' | 'danger' | 'lavender';

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: PillTone;
}) {
  const { colors } = useTheme();

  const palette =
    tone === 'success'
      ? { bg: colors.success, fg: colors.successInk }
      : tone === 'warning'
        ? { bg: colors.warningBg, fg: colors.warningInk }
        : tone === 'danger'
          ? { bg: colors.dangerBg, fg: colors.dangerInk }
          : tone === 'lavender'
            ? { bg: colors.lavender, fg: colors.lavenderInk }
            : { bg: colors.sage, fg: colors.sageInk };

  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
