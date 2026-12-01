import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';

export function ThemeToggleButton({ compact: _compact = false }: { compact?: boolean }) {
  const { isDark, colors, toggleTheme } = useTheme();

  return (
    <Pressable
      onPress={toggleTheme}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      style={({ pressed }) => [
        styles.circle,
        {
          backgroundColor: colors.cardAlt,
          borderColor: pressed ? colors.yellow : colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.icon,
          { color: isDark ? colors.yellow : colors.ink },
        ]}
      >
        {isDark ? '☀' : '☾'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 17,
    lineHeight: 20,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.9 }],
  },
});
