import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { pressedFeedback, radius } from '../../theme/tokens';

type SeamlessHeaderProps = {
  title: string;
  canGoBack: boolean;
  onBack: () => void;
};

export function SeamlessHeader({
  title,
  canGoBack,
  onBack,
}: SeamlessHeaderProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: colors.canvas,
          paddingTop: insets.top + 10,
        },
      ]}
    >
      <View style={styles.inner}>
        {canGoBack ? (
          <Pressable
            onPress={onBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            style={({ pressed }) => [
              styles.backCircle,
              {
                backgroundColor: colors.card,
                borderColor: pressed ? colors.yellow : colors.border,
              },
              pressed && pressedFeedback,
            ]}
          >
            <Text style={[styles.backChevron, { color: colors.ink }]}>‹</Text>
          </Pressable>
        ) : null}
        <Text
          numberOfLines={1}
          style={[styles.title, { color: colors.ink }]}
        >
          {title}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 640,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  backCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backChevron: {
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '400',
    marginTop: -2,
    marginLeft: -2,
  },
  title: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});
