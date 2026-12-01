import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBadge } from '../asprak/StatusBadge';
import { formatIndonesianDate } from '../asprak/SessionCard';
import { useTheme } from '../../context/ThemeContext';
import { PracticumSession } from '../../types/attendance';
import { radius } from '../../theme/tokens';

type PraktikanSessionCardProps = {
  session: PracticumSession;
  footerNote?: string;
  onPress: () => void;
};

export function PraktikanSessionCard({
  session,
  footerNote,
  onPress,
}: PraktikanSessionCardProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.classBadge, { backgroundColor: colors.sage }]}>
          <Text style={[styles.classBadgeText, { color: colors.sageInk }]}>
            {session.className}
          </Text>
        </View>
        <StatusBadge status={session.status} size="sm" />
      </View>

      <Text style={[styles.title, { color: colors.ink }]}>
        {session.practicalName}
      </Text>

      <View
        style={[
          styles.metaContainer,
          { borderTopColor: colors.border, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.muted }]}>Jadwal</Text>
          <Text style={[styles.metaValue, { color: colors.ink }]}>
            {formatIndonesianDate(session.date)} • {session.startTime}–
            {session.endTime}
          </Text>
        </View>
        {session.room ? (
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.muted }]}>
              Ruangan
            </Text>
            <Text style={[styles.metaValue, { color: colors.ink }]}>
              {session.room}
            </Text>
          </View>
        ) : null}
        {session.assistantName ? (
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.muted }]}>
              Asprak
            </Text>
            <Text style={[styles.metaValue, { color: colors.ink }]}>
              {session.assistantName}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerNote, { color: colors.muted }]}>
          {footerNote ?? ' '}
        </Text>
        <Text style={[styles.detailLink, { color: colors.yellow }]}>
          Detail →
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
  },
  cardPressed: {
    opacity: 0.88,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  classBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  classBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    marginBottom: 10,
  },
  metaContainer: {
    gap: 5,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaLabel: {
    fontSize: 13,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  footerNote: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  detailLink: {
    fontSize: 13,
    fontWeight: '700',
  },
});
