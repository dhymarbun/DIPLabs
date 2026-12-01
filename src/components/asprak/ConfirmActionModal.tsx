import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { pressedFeedback, radius } from '../../theme/tokens';

type ConfirmActionModalProps = {
  visible: boolean;
  title: string;
  subject?: string;
  description: string;
  confirmLabel: string;
  confirmTone?: 'primary' | 'danger' | 'success';
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmActionModal({
  visible,
  title,
  subject,
  description,
  confirmLabel,
  confirmTone = 'primary',
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  const { colors, isDark } = useTheme();

  const confirmBg =
    confirmTone === 'danger'
      ? isDark
        ? '#A83A28'
        : '#8B3524'
      : confirmTone === 'success'
        ? isDark
          ? '#3F6A2B'
          : '#425D28'
        : colors.yellow;

  const confirmTextColor =
    confirmTone === 'primary' ? colors.yellowInk : '#FFFFFF';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.dialog,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
          {subject ? (
            <Text style={[styles.subject, { color: colors.ink }]}>
              {subject}
            </Text>
          ) : null}
          <Text style={[styles.description, { color: colors.muted }]}>
            {description}
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.confirmButton,
                { backgroundColor: confirmBg },
                pressed && pressedFeedback,
              ]}
            >
              <Text
                style={[
                  styles.confirmButtonText,
                  { color: confirmTextColor },
                ]}
              >
                {confirmLabel}
              </Text>
            </Pressable>

            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && pressedFeedback,
              ]}
            >
              <Text style={[styles.cancelButtonText, { color: colors.ink }]}>
                Batal
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.xl,
    padding: 24,
    borderWidth: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 8,
  },
  subject: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 22,
  },
  actions: {
    gap: 6,
  },
  confirmButton: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelButton: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
