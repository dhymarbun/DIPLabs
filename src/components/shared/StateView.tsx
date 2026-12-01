import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';

type StateKind = 'loading' | 'empty' | 'error' | 'unauthorized';

type StateViewProps = {
  kind: StateKind;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function StateView({
  kind,
  title,
  message,
  actionLabel,
  onAction,
}: StateViewProps) {
  const { colors } = useTheme();
  const isError = kind === 'error' || kind === 'unauthorized';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isError ? colors.dangerBg : colors.card,
          borderColor: isError ? colors.danger : colors.border,
        },
      ]}
    >
      {kind === 'loading' ? (
        <ActivityIndicator
          size="small"
          color={colors.yellow}
          style={styles.spinner}
        />
      ) : null}
      {title ? (
        <Text
          style={[
            styles.title,
            { color: isError ? colors.dangerInk : colors.ink },
          ]}
        >
          {title}
        </Text>
      ) : null}
      <Text
        style={[
          styles.message,
          { color: isError ? colors.dangerInk : colors.muted },
        ]}
      >
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: colors.yellow },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.actionText, { color: colors.yellowInk }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  spinner: {
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  actionBtn: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radius.pill,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
