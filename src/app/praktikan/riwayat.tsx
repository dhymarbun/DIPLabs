import React, { useMemo } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAttendance } from '../../context/AttendanceContext';
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { AttendanceRecord } from '../../types/attendance';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { radius } from '../../theme/tokens';

export function formatCheckInTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

const MONTHS_SHORT = [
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

function formatIndonesianDateShort(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  return `${day} ${MONTHS_SHORT[month - 1] ?? ''} ${year}`;
}

export default function PraktikanHistoryScreen() {
  const router = useRouter();
  const { currentUser, sessions, getAttendanceForStudent } = useAttendance();
  const { myPermissions } = usePermissions();
  const { colors } = useTheme();

  const isPraktikan = currentUser?.role === 'praktikan';

  const myRecords = useMemo(() => {
    if (!isPraktikan || !currentUser) return [];
    const baseRecords = [...getAttendanceForStudent(currentUser.id)];
    const existingSessionIds = new Set(baseRecords.map((r) => r.sessionId));

    const approvedFallbacks: AttendanceRecord[] = [];
    for (const p of myPermissions) {
      if (p.status !== 'approved' || existingSessionIds.has(p.sessionId)) {
        continue;
      }
      existingSessionIds.add(p.sessionId);
      approvedFallbacks.push({
        sessionId: p.sessionId,
        studentId: p.studentId,
        studentName: p.studentName,
        checkedInAt: p.reviewedAt ?? p.createdAt,
        status: 'excused',
      });
    }

    return [...baseRecords, ...approvedFallbacks].sort((a, b) =>
      b.checkedInAt.localeCompare(a.checkedInAt)
    );
  }, [isPraktikan, currentUser, getAttendanceForStudent, myPermissions]);

  if (!isPraktikan || !currentUser) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Masuk sebagai praktikan"
            message="Pilih akun praktikan terlebih dahulu untuk melihat riwayat presensi."
            actionLabel="Pilih Akun"
            onAction={() => router.replace('/')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View
            style={[styles.summaryCard, { backgroundColor: colors.yellow }]}
          >
            <Text style={[styles.summaryLabel, { color: colors.yellowInk }]}>
              Total Kehadiran
            </Text>
            <Text style={[styles.summaryValue, { color: colors.yellowInk }]}>
              {myRecords.length}
            </Text>
            <Text style={[styles.summarySub, { color: colors.yellowInk }]}>
              sesi tercatat
            </Text>
          </View>

          {myRecords.length === 0 ? (
            <StateView
              kind="empty"
              title="Belum ada riwayat presensi"
              message="Catatan kehadiran Anda akan muncul di sini setelah melakukan presensi pada sesi yang dibuka."
            />
          ) : (
            <View
              style={[
                styles.listCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {myRecords.map((record) => {
                const session = sessions.find((s) => s.id === record.sessionId);
                const isExcused = record.status === 'excused';
                const isLate = !isExcused && record.timing === 'late';

                return (
                  <View
                    key={`${record.sessionId}-${record.studentId}`}
                    style={[
                      styles.row,
                      { borderBottomColor: colors.border },
                    ]}
                  >
                    <View style={styles.rowMain}>
                      <Text style={[styles.rowTitle, { color: colors.ink }]}>
                        {session?.practicalName ?? record.sessionId}
                      </Text>
                      <Text style={[styles.rowSub, { color: colors.muted }]}>
                        {session?.className ?? '-'} •{' '}
                        {session
                          ? `${formatIndonesianDateShort(session.date)} • ${session.startTime}–${session.endTime}`
                          : 'Sesi tidak tersedia'}
                      </Text>
                      <View style={styles.badgeWrap}>
                        {isExcused ? (
                          <StatusPill label="Izin" tone="lavender" />
                        ) : isLate ? (
                          <StatusPill
                            label={`Terlambat ${record.lateMinutes ?? 0}m`}
                            tone="danger"
                          />
                        ) : (
                          <StatusPill label="Tepat Waktu" tone="success" />
                        )}
                      </View>
                    </View>
                    <Text
                      style={[styles.rowTime, { color: colors.successInk }]}
                    >
                      {formatCheckInTime(record.checkedInAt)}
                    </Text>
                  </View>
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
  safeArea: { flex: 1 },
  guardWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  scrollContent: { padding: 20, paddingBottom: 28, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 16 },
  summaryCard: {
    borderRadius: radius.xl,
    padding: 20,
    alignItems: 'center',
    gap: 2,
  },
  summaryLabel: { fontSize: 12, fontWeight: '700', opacity: 0.8 },
  summaryValue: { fontSize: 36, fontWeight: '800' },
  summarySub: { fontSize: 12, fontWeight: '600', opacity: 0.85 },
  listCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowMain: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  rowSub: { fontSize: 12 },
  badgeWrap: { flexDirection: 'row', marginTop: 2 },
  rowTime: { fontSize: 13, fontWeight: '700' },
});
