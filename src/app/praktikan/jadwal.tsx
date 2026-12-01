import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { SessionStatus } from '../../types/attendance';
import {
  getGroupedCardRadius,
  pressedFeedback,
  radius,
} from '../../theme/tokens';

type Filter = 'all' | SessionStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'open', label: 'Dibuka' },
  { key: 'upcoming', label: 'Belum Dibuka' },
  { key: 'closed', label: 'Ditutup' },
];

export default function PraktikanScheduleScreen() {
  const router = useRouter();
  const { authUser } = useAuth();
  const { colors, isDark } = useTheme();
  const { sessions, sessionsLoading, attendanceError, getAttendanceForStudent } =
    useAttendance();
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  };

  const attended = useMemo(
    () =>
      new Set(
        authUser
          ? getAttendanceForStudent(authUser.uid).map((record) => record.sessionId)
          : []
      ),
    [authUser, getAttendanceForStudent]
  );

  const shown = useMemo(
    () =>
      filter === 'all'
        ? sessions
        : sessions.filter((item) => item.status === filter),
    [filter, sessions]
  );

  if (!authUser || authUser.role !== 'praktikan') {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Akses praktikan diperlukan"
            message="Masuk dengan akun praktikan untuk melihat jadwal Anda."
            actionLabel="Ke halaman login"
            onAction={() => router.replace('/auth/login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullRefresh}
            colors={[colors.yellow]}
            progressBackgroundColor={colors.card}
            tintColor={colors.yellow}
          />
        }
      >
        <View style={styles.container}>
          <Text style={[styles.title, { color: colors.ink }]}>
            Jadwal Praktikum
          </Text>

          <View
            style={[
              styles.filterTrack,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            {FILTERS.map((item) => {
              const active = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  style={({ pressed }) => [
                    styles.filterSegment,
                    active && {
                      backgroundColor: isDark
                        ? colors.yellowSoft
                        : colors.yellow,
                    },
                    pressed && pressedFeedback,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.filterText,
                      {
                        color: active
                          ? isDark
                            ? colors.yellowSoftInk
                            : colors.yellowInk
                          : colors.muted,
                      },
                      active && styles.filterTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.muted }]}>
            {filter === 'all'
              ? 'Semua sesi Anda'
              : `Sesi ${FILTERS.find((item) => item.key === filter)?.label.toLowerCase()}`}
          </Text>

          {sessionsLoading ? (
            <StateView
              kind="loading"
              title="Memuat jadwal..."
              message="Mengambil jadwal praktikum secara real-time."
            />
          ) : attendanceError ? (
            <StateView
              kind="error"
              title="Jadwal tidak dapat dimuat"
              message={attendanceError}
            />
          ) : shown.length === 0 ? (
            <StateView
              kind="empty"
              title="Belum ada jadwal"
              message="Anda belum terdaftar pada sesi untuk status ini."
            />
          ) : (
            <View style={styles.list}>
              {shown.map((session, index) => {
                const isAttended = attended.has(session.id);
                const pillTone =
                  session.status === 'open'
                    ? 'success'
                    : session.status === 'closed'
                      ? 'danger'
                      : 'warning';
                const pillLabel =
                  session.status === 'open'
                    ? 'DIBUKA'
                    : session.status === 'closed'
                      ? 'DITUTUP'
                      : 'BELUM DIBUKA';

                return (
                  <Pressable
                    key={session.id}
                    onPress={() => router.push(`/praktikan/${session.id}`)}
                    style={({ pressed }) => [
                      styles.card,
                      {
                        backgroundColor: colors.card,
                        borderColor: pressed ? colors.yellow : colors.border,
                      },
                      getGroupedCardRadius(index, shown.length),
                      pressed && pressedFeedback,
                    ]}
                  >
                    <View style={styles.cardTop}>
                      <Text
                        style={[
                          styles.classBadge,
                          {
                            backgroundColor: colors.sage,
                            color: colors.sageInk,
                          },
                        ]}
                      >
                        Kelas {session.className}
                      </Text>
                      <StatusPill label={pillLabel} tone={pillTone} />
                    </View>

                    <Text style={[styles.cardTitle, { color: colors.ink }]}>
                      {session.practicalName}
                    </Text>

                    <Text style={[styles.line, { color: colors.ink }]}>
                      {session.date}
                    </Text>
                    <Text style={[styles.line, { color: colors.ink }]}>
                      {session.startTime}–{session.endTime} WIB
                      {session.room ? ` · ${session.room}` : ''}
                    </Text>
                    <Text style={[styles.assistant, { color: colors.muted }]}>
                      Asprak: {session.assistantName ?? '-'}
                    </Text>

                    <View
                      style={[
                        styles.footer,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <Text
                        style={[
                          styles.attendance,
                          {
                            color: isAttended
                              ? colors.successInk
                              : colors.muted,
                          },
                        ]}
                      >
                        {isAttended
                          ? 'Sudah presensi'
                          : session.status === 'open'
                            ? 'Belum presensi'
                            : session.status === 'closed'
                              ? 'Masa presensi telah berakhir.'
                              : 'Presensi belum tersedia.'}
                      </Text>
                      <Text style={[styles.detailLink, { color: colors.yellow }]}>
                        Detail →
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  guardWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 640,
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  filterTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    padding: 4,
    gap: 2,
  },
  filterSegment: {
    flexGrow: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  list: {
    gap: 1,
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  classBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  line: {
    fontSize: 13,
  },
  assistant: {
    fontSize: 12,
  },
  footer: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attendance: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.88,
  },
});
