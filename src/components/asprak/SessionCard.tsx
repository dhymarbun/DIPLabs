import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PracticumSession } from '../../types/attendance';
import { useTheme } from '../../context/ThemeContext';
import { StatusBadge } from './StatusBadge';
import { pressedFeedback, radius } from '../../theme/tokens';

type SessionCardProps = {
  session: PracticumSession;
  attendanceCount: number;
  onPress: () => void;
};

export function formatIndonesianDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dateObj = new Date(year, month, day);
  if (Number.isNaN(dateObj.getTime())) return isoDate;

  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return `${days[dateObj.getDay()]}, ${day} ${months[month]} ${year}`;
}

export function SessionCard({
  session,
  attendanceCount,
  onPress,
}: SessionCardProps) {
  const { colors } = useTheme();
  const totalParticipants = session.participantIds?.length ?? 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: pressed ? colors.yellow : colors.border,
        },
        pressed && pressedFeedback,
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
        <Text style={[styles.attendanceCountText, { color: colors.muted }]}>
          {attendanceCount}
          {totalParticipants > 0 ? `/${totalParticipants}` : ''} hadir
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
    borderWidth: 1,
    overflow: 'hidden',
    padding: 20,
    marginBottom: 14,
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
  },
  attendanceCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailLink: {
    fontSize: 13,
    fontWeight: '700',
  },
});
