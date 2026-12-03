import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ConfirmActionModal } from '../../components/asprak/ConfirmActionModal';
import { formatIndonesianDate } from '../../components/asprak/SessionCard';
import { StatusBadge } from '../../components/asprak/StatusBadge';
import { StatusPill } from '../../components/shared/StatusPill';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { getScheduleStatus, getScheduleMessage } from '../../utils/sessionSchedule';
import { ThemeColors } from '../../theme/tokens';

export function formatCheckInTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

export default function AsistenSessionDetailScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const {
    sessions,
    sessionsLoading,
    students,
    openSession,
    closeSession,
    getAttendanceForSession,
  } = useAttendance();

  const [pendingAction, setPendingAction] = useState<'open' | 'close' | null>(
    null
  );
  const [processing, setProcessing] = useState<boolean>(false);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const session = useMemo(
    () => sessions.find((s) => s.id === sessionId),
    [sessions, sessionId]
  );

  const sessionRecords = useMemo(() => {
    if (!session) return [];
    return [...getAttendanceForSession(session.id)].sort((a, b) =>
      a.checkedInAt.localeCompare(b.checkedInAt)
    );
  }, [session, getAttendanceForSession]);

  if (sessionsLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.notFound}>
          <ActivityIndicator size="large" color={colors.yellow} />
          <Text style={styles.notFoundText}>Memuat detail sesi...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!session) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Sesi tidak ditemukan.</Text>
          <Pressable
            onPress={() => router.replace('/asprak')}
            style={styles.backBtn}
          >
            <Text style={styles.backBtnText}>Kembali</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const totalParticipants = session.participantIds?.length ?? 0;

  const scheduleStatus = getScheduleStatus(session, now);
  const scheduleMessage = getScheduleMessage(session, now);
  const canOpenBySchedule = scheduleStatus === 'within' && session.status === 'upcoming';

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const actionToRun = pendingAction;
    setPendingAction(null);
    setProcessing(true);
    try {
      if (actionToRun === 'open') {
        await openSession(session.id);
        setNotice({
          tone: 'success',
          text: 'Sesi dibuka. Praktikan sudah bisa melakukan presensi.',
        });
      } else {
        await closeSession(session.id);
        setNotice({
          tone: 'success',
          text: 'Sesi ditutup.',
        });
      }
    } catch (err) {
      setNotice({
        tone: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengubah status sesi di Firestore.',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {notice ? (
            <View
              style={[
                styles.noticeBox,
                notice.tone === 'error' && styles.noticeBoxError,
              ]}
            >
              <Text
                style={[
                  styles.noticeText,
                  notice.tone === 'error' && styles.noticeTextError,
                ]}
              >
                {notice.text}
              </Text>
            </View>
          ) : null}

          {/* Detail Sesi */}
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.classBadge}>{session.className}</Text>
              <StatusBadge status={session.status} />
            </View>

            <Text style={styles.title}>{session.practicalName}</Text>

            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Tanggal</Text>
                <Text style={styles.infoValue}>
                  {formatIndonesianDate(session.date)}
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Waktu</Text>
                <Text style={styles.infoValue}>
                  {session.startTime} – {session.endTime} WIB
                </Text>
              </View>
              {session.openedAt ? (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Dibuka Pada</Text>
                  <Text style={styles.infoValue}>
                    {formatCheckInTime(session.openedAt)} WIB
                  </Text>
                </View>
              ) : null}
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Ruangan</Text>
                <Text style={styles.infoValue}>{session.room ?? '-'}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Asisten</Text>
                <Text style={styles.infoValue}>
                  {session.assistantName ?? '-'}
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Kehadiran</Text>
                <Text style={styles.infoValue}>
                  {sessionRecords.length}
                  {totalParticipants > 0 ? ` / ${totalParticipants}` : ''}{' '}
                  praktikan
                </Text>
              </View>
            </View>

            {scheduleMessage && (
              <View style={styles.scheduleMessage}>
                <Text style={styles.scheduleMessageText}>{scheduleMessage}</Text>
              </View>
            )}

            {/* Tombol Buka / Tutup Sesi */}
            <View style={styles.actionRow}>
              <Pressable
                disabled={!canOpenBySchedule || session.status === 'open' || processing}
                onPress={() => setPendingAction('open')}
                style={[
                  styles.actionBtn,
                  session.status === 'open' || processing || !canOpenBySchedule
                    ? styles.btnDisabled
                    : styles.openBtn,
                ]}
              >
                <Text
                  style={[
                    styles.actionBtnText,
                    (session.status === 'open' || processing) &&
                      styles.btnTextDisabled,
                  ]}
                >
                  {session.status === 'open' ? 'Sedang Dibuka' : 'Buka Sesi'}
                </Text>
              </Pressable>

              <Pressable
                disabled={session.status !== 'open' || processing}
                onPress={() => setPendingAction('close')}
                style={[
                  styles.actionBtn,
                  session.status !== 'open' || processing
                    ? styles.btnDisabled
                    : styles.closeBtn,
                ]}
              >
                <Text
                  style={[
                    styles.actionBtnText,
                    (session.status !== 'open' || processing) &&
                      styles.btnTextDisabled,
                  ]}
                >
                  Tutup Sesi
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Daftar Hadir */}
          <View style={styles.card}>
            <View style={styles.recapHeader}>
              <Text style={styles.sectionTitle}>
                Daftar Hadir ({sessionRecords.length})
              </Text>
              <Pressable
                onPress={() => router.push(`/asprak/rekap/${session.id}`)}
              >
                <Text style={styles.linkText}>Lihat Rekap →</Text>
              </Pressable>
            </View>

            {sessionRecords.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada praktikan yang melakukan presensi.
              </Text>
            ) : (
              <View style={styles.recordList}>
                {sessionRecords.map((record, index) => {
                  const student = students.find(
                    (s) => s.id === record.studentId
                  );
                  const isExcused = record.status === 'excused';
                  const isLate = !isExcused && record.timing === 'late';
                  return (
                    <View
                      key={`${record.sessionId}-${record.studentId}`}
                      style={styles.recordItem}
                    >
                      <Text style={styles.recordNo}>{index + 1}.</Text>
                      <View style={styles.recordMain}>
                        <Text style={styles.recordName}>
                          {record.studentName}
                        </Text>
                        <Text style={styles.recordSub}>
                          {student?.nim ?? record.studentId}
                        </Text>
                        <View style={styles.recordBadgeRow}>
                          {isExcused ? (
                            <StatusPill label="Izin (Bebas Denda)" tone="lavender" />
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
                      <Text style={styles.recordTime}>
                        {formatCheckInTime(record.checkedInAt)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <ConfirmActionModal
        visible={pendingAction !== null}
        title={pendingAction === 'open' ? 'Buka Sesi?' : 'Tutup Sesi?'}
        description={
          pendingAction === 'open'
            ? `Buka presensi untuk ${session.practicalName} (${session.className})?`
            : `Tutup presensi untuk ${session.practicalName} (${session.className})?`
        }
        confirmLabel={pendingAction === 'open' ? 'Buka' : 'Tutup'}
        confirmTone={pendingAction === 'close' ? 'danger' : 'primary'}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 16 },
  noticeBox: { backgroundColor: colors.yellowSoft, borderColor: colors.yellowSoft, borderWidth: 1, borderRadius: 14, padding: 12 },
  noticeBoxError: { backgroundColor: colors.rose, borderColor: colors.rose },
  noticeText: { fontSize: 13, color: colors.ink, fontWeight: '600' },
  noticeTextError: { color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: colors.card },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  classBadge: { backgroundColor: colors.sage, color: colors.ink, fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  title: { fontSize: 22, fontWeight: '600', color: colors.ink, marginBottom: 14 },
  infoList: { borderTopWidth: 1, borderColor: colors.canvas, paddingTop: 12, gap: 8 },
  infoItem: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  infoLabel: { fontSize: 13, color: colors.muted },
  infoValue: { fontSize: 13, fontWeight: '600', color: colors.ink, flex: 1, textAlign: 'right' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionBtn: { flex: 1, paddingVertical: 13, borderRadius: 999, alignItems: 'center' },
  openBtn: { backgroundColor: colors.successInk },
  closeBtn: { backgroundColor: colors.danger },
  btnDisabled: { backgroundColor: colors.border },
  actionBtnText: { fontSize: 13, fontWeight: '700', color: colors.card },
  btnTextDisabled: { color: colors.muted },
  recapHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: colors.ink },
  linkText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  emptyText: { fontSize: 13, color: colors.muted, paddingVertical: 12 },
  recordList: { gap: 8 },
  recordItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.canvas, gap: 8 },
  recordNo: { fontSize: 13, color: colors.muted, width: 22 },
  recordMain: { flex: 1 },
  recordName: { fontSize: 14, fontWeight: '600', color: colors.ink },
  recordSub: { fontSize: 12, color: colors.muted },
  recordBadgeRow: { flexDirection: 'row', marginTop: 4 },
  recordTime: { fontSize: 13, fontWeight: '600', color: colors.successInk },
  notFound: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  notFoundText: { fontSize: 15, color: colors.muted },
  backBtn: { backgroundColor: colors.yellow, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999 },
  backBtnText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  scheduleMessage: { marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: colors.yellowSoft, borderWidth: 1, borderColor: colors.yellowSoft },
  scheduleMessageText: { fontSize: 13, color: colors.ink, fontWeight: '600', textAlign: 'center' },
});
