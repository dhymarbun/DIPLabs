import React, { useMemo, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBadge } from '../../components/asprak/StatusBadge';
import { formatIndonesianDate } from '../../components/asprak/SessionCard';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { useAttendance } from '../../context/AttendanceContext';
import { useLaboratoryManagement } from '../../context/LaboratoryManagementContext';
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCheckInTime } from './riwayat';
import { formatRupiah, radius } from '../../theme/tokens';

export default function PraktikanSessionDetailScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { currentUser, sessions, getAttendanceForStudent } = useAttendance();
  const { laboratories } = useLaboratoryManagement();
  const { submitPermission, myPermissions } = usePermissions();
  const { colors } = useTheme();

  const [permissionReason, setPermissionReason] = useState('');
  const [permissionFeedback, setPermissionFeedback] = useState<string | null>(
    null
  );
  const [permissionSubmitting, setPermissionSubmitting] = useState(false);

  const session = useMemo(
    () => sessions.find((s) => s.id === sessionId),
    [sessions, sessionId]
  );

  const laboratory = useMemo(() => {
    if (!session) return undefined;
    return laboratories.find(
      (lab) =>
        (session.labId && lab.id === session.labId) ||
        (lab.room && lab.room.toLowerCase() === (session.room ?? '').toLowerCase()) ||
        lab.name.toLowerCase() === (session.room ?? '').toLowerCase()
    );
  }, [laboratories, session]);

  const myRecord = useMemo(() => {
    if (!currentUser || !session) return undefined;
    return getAttendanceForStudent(currentUser.id).find(
      (r) => r.sessionId === session.id
    );
  }, [currentUser, session, getAttendanceForStudent]);

  const hasActivePermissionForSession = useMemo(
    () =>
      myPermissions.some(
        (p) => p.sessionId === session?.id && p.status !== 'rejected'
      ),
    [myPermissions, session?.id]
  );

  const hasRejectedPermissionForSession = useMemo(
    () =>
      !hasActivePermissionForSession &&
      myPermissions.some(
        (p) => p.sessionId === session?.id && p.status === 'rejected'
      ),
    [hasActivePermissionForSession, myPermissions, session?.id]
  );

  const isPraktikan = currentUser?.role === 'praktikan';
  const canCheckIn =
    isPraktikan &&
    session?.status === 'open' &&
    !myRecord &&
    !hasActivePermissionForSession;
  const canSubmitPermission = session?.status === 'open';
  const isParticipant = session?.participantIds?.includes(
    currentUser?.id ?? ''
  );

  const handlePresensi = () => {
    if (session) router.push(`/praktikan/presensi/${session.id}`);
  };

  const handleSubmitPermission = async () => {
    if (!session || permissionSubmitting) return;
    setPermissionSubmitting(true);
    setPermissionFeedback(null);
    const result = await submitPermission(session.id, permissionReason);
    setPermissionSubmitting(false);
    if (result.ok) {
      setPermissionReason('');
      setPermissionFeedback(
        `Pengajuan tersimpan. Kategori AI: ${result.aiClassification?.category ?? 'tidak diketahui'}. Keputusan tetap ditentukan asprak.`
      );
    } else {
      setPermissionFeedback(result.error ?? 'Pengajuan izin gagal disimpan.');
    }
  };

  if (!session) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="empty"
            title="Sesi tidak ditemukan"
            message="Data sesi praktikum ini tidak tersedia."
            actionLabel="Kembali"
            onAction={() => router.replace('/praktikan')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!isPraktikan || !currentUser) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Masuk sebagai praktikan"
            message="Pilih akun praktikan terlebih dahulu untuk melakukan presensi."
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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Session Details Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.headerRow}>
              <Text
                style={[
                  styles.classBadge,
                  { backgroundColor: colors.sage, color: colors.sageInk },
                ]}
              >
                {session.className}
              </Text>
              <StatusBadge status={session.status} />
            </View>

            <Text style={[styles.title, { color: colors.ink }]}>
              {session.practicalName}
            </Text>

            <View
              style={[styles.infoList, { borderTopColor: colors.border }]}
            >
              <View style={styles.infoItem}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  Tanggal
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  {formatIndonesianDate(session.date)}
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  Waktu
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  {session.startTime} – {session.endTime} WIB
                </Text>
              </View>
              {session.openedAt ? (
                <View style={styles.infoItem}>
                  <Text style={[styles.infoLabel, { color: colors.muted }]}>
                    Dibuka Pada
                  </Text>
                  <Text style={[styles.infoValue, { color: colors.ink }]}>
                    {formatCheckInTime(session.openedAt)} WIB
                  </Text>
                </View>
              ) : null}
              <View style={styles.infoItem}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  Ruangan
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  {session.room ?? '-'}
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  Asprak
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  {session.assistantName ?? '-'}
                </Text>
              </View>
              {laboratory ? (
                <>
                  <View style={styles.infoItem}>
                    <Text style={[styles.infoLabel, { color: colors.muted }]}>
                      Toleransi
                    </Text>
                    <Text style={[styles.infoValue, { color: colors.ink }]}>
                      {laboratory.lateGraceMinutes} menit
                    </Text>
                  </View>
                  <View style={styles.infoItem}>
                    <Text style={[styles.infoLabel, { color: colors.muted }]}>
                      Denda Terlambat
                    </Text>
                    <Text style={[styles.infoValue, { color: colors.ink }]}>
                      {laboratory.lateFeeAmount > 0
                        ? formatRupiah(laboratory.lateFeeAmount)
                        : 'Tidak ada'}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>

            {isParticipant === false ? (
              <View
                style={[
                  styles.warningBox,
                  { backgroundColor: colors.warningBg },
                ]}
              >
                <Text style={[styles.warningText, { color: colors.warningInk }]}>
                  Anda tidak terdaftar sebagai peserta sesi ini. Presensi tetap
                  dapat dicoba, namun asprak mungkin tidak mengikutsertakan
                  Anda.
                </Text>
              </View>
            ) : null}
          </View>

          {/* Attendance Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              Presensi
            </Text>

            {myRecord ? (
              <View
                style={[
                  styles.checkedInBox,
                  { backgroundColor: colors.success },
                ]}
              >
                <View style={styles.checkedInTop}>
                  <Text
                    style={[
                      styles.checkedInTitle,
                      { color: colors.successInk },
                    ]}
                  >
                    Sudah Presensi
                  </Text>
                  {myRecord.status === 'excused' ? (
                    <StatusPill label="Izin" tone="lavender" />
                  ) : myRecord.timing === 'late' ? (
                    <StatusPill
                      label={`Terlambat ${myRecord.lateMinutes ?? 0}m`}
                      tone="danger"
                    />
                  ) : (
                    <StatusPill label="Tepat Waktu" tone="success" />
                  )}
                </View>
                <Text
                  style={[styles.checkedInTime, { color: colors.successInk }]}
                >
                  {formatCheckInTime(myRecord.checkedInAt)}
                </Text>
                <Text
                  style={[styles.checkedInSub, { color: colors.successInk }]}
                >
                  Kehadiran Anda tercatat pada sesi ini.
                </Text>
              </View>
            ) : hasActivePermissionForSession ? (
              <View
                style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}
              >
                <Text style={[styles.infoBoxTitle, { color: colors.ink }]}>
                  Pengajuan izin tercatat
                </Text>
                <Text style={[styles.infoBoxSub, { color: colors.muted }]}>
                  Anda sudah mengajukan izin yang sedang menunggu atau disetujui
                  untuk sesi ini. Presensi tidak perlu dilakukan.
                </Text>
              </View>
            ) : session.status === 'upcoming' ? (
              <View
                style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}
              >
                <Text style={[styles.infoBoxTitle, { color: colors.ink }]}>
                  Sesi belum dibuka
                </Text>
                <Text style={[styles.infoBoxSub, { color: colors.muted }]}>
                  Asprak belum membuka presensi. Tombol presensi akan aktif
                  begitu sesi dibuka.
                </Text>
              </View>
            ) : session.status === 'closed' ? (
              <View
                style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}
              >
                <Text style={[styles.infoBoxTitle, { color: colors.ink }]}>
                  Sesi sudah ditutup
                </Text>
                <Text style={[styles.infoBoxSub, { color: colors.muted }]}>
                  Masa presensi untuk sesi ini telah berakhir.
                </Text>
              </View>
            ) : (
              <>
                {hasRejectedPermissionForSession ? (
                  <View
                    style={[
                      styles.warningBox,
                      { backgroundColor: colors.warningBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.warningText,
                        { color: colors.warningInk },
                      ]}
                    >
                      Pengajuan izin sebelumnya ditolak. Anda masih dapat
                      melakukan presensi selama sesi dibuka.
                    </Text>
                  </View>
                ) : null}
                <Pressable
                  disabled={!canCheckIn}
                  onPress={handlePresensi}
                  style={({ pressed }) => [
                    styles.presensiBtn,
                    { backgroundColor: colors.yellow },
                    !canCheckIn && styles.btnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.presensiBtnText, { color: colors.yellowInk }]}
                  >
                    Lakukan Presensi Lokasi
                  </Text>
                </Pressable>
              </>
            )}
          </View>

          {/* Permission Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              Ajukan Izin
            </Text>
            {myRecord ? (
              <View
                style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}
              >
                <Text style={[styles.infoBoxTitle, { color: colors.ink }]}>
                  Presensi sudah tercatat
                </Text>
                <Text style={[styles.infoBoxSub, { color: colors.muted }]}>
                  Anda sudah tercatat hadir pada sesi ini sehingga tidak perlu
                  mengajukan izin.
                </Text>
              </View>
            ) : hasActivePermissionForSession ? (
              <View
                style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}
              >
                <Text style={[styles.infoBoxTitle, { color: colors.ink }]}>
                  Pengajuan izin sudah tercatat
                </Text>
                <Text style={[styles.infoBoxSub, { color: colors.muted }]}>
                  Anda sudah memiliki pengajuan izin yang sedang menunggu atau
                  telah disetujui untuk sesi ini.
                </Text>
              </View>
            ) : !canSubmitPermission ? (
              <View
                style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}
              >
                <Text style={[styles.infoBoxTitle, { color: colors.ink }]}>
                  {session.status === 'upcoming'
                    ? 'Pengajuan izin tidak tersedia'
                    : 'Sesi sudah ditutup'}
                </Text>
                <Text style={[styles.infoBoxSub, { color: colors.muted }]}>
                  {session.status === 'upcoming'
                    ? 'Pengajuan izin hanya dapat dilakukan saat sesi dibuka.'
                    : 'Sesi sudah ditutup. Pengajuan izin tidak dapat dilakukan.'}
                </Text>
              </View>
            ) : (
              <>
                <Text style={[styles.permissionHelp, { color: colors.muted }]}>
                  Tulis alasan ketidakhadiran. Sistem memberi klasifikasi AI
                  sebagai informasi pendukung; keputusan akhir tetap oleh
                  asprak.
                </Text>
                <Text style={[styles.permissionLabel, { color: colors.ink }]}>
                  Alasan Izin<Text style={{ color: colors.danger }}> *</Text>
                </Text>
                <TextInput
                  value={permissionReason}
                  onChangeText={setPermissionReason}
                  placeholder="Contoh: sedang sakit dan perlu istirahat"
                  placeholderTextColor={colors.muted}
                  multiline
                  editable={!permissionSubmitting}
                  style={[
                    styles.permissionInput,
                    {
                      backgroundColor: colors.cardAlt,
                      borderColor: colors.border,
                      color: colors.ink,
                    },
                  ]}
                />
                {permissionFeedback ? (
                  <View
                    style={[
                      styles.feedbackBanner,
                      { backgroundColor: colors.yellowSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackText,
                        { color: colors.yellowSoftInk },
                      ]}
                    >
                      {permissionFeedback}
                    </Text>
                  </View>
                ) : null}
                <Pressable
                  onPress={handleSubmitPermission}
                  disabled={permissionSubmitting || !permissionReason.trim()}
                  style={({ pressed }) => [
                    styles.presensiBtn,
                    { backgroundColor: colors.yellow },
                    (permissionSubmitting || !permissionReason.trim()) &&
                      styles.btnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.presensiBtnText,
                      { color: colors.yellowInk },
                    ]}
                  >
                    {permissionSubmitting
                      ? 'Mengirim...'
                      : 'Kirim Pengajuan Izin'}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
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
  card: {
    borderRadius: radius.xl,
    padding: 20,
    gap: 12,
  },
  headerRow: {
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
  title: { fontSize: 20, fontWeight: '700' },
  infoList: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  infoItem: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  warningBox: { borderRadius: radius.md, padding: 12 },
  warningText: { fontSize: 12, lineHeight: 18 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  checkedInBox: { borderRadius: radius.md, padding: 16, gap: 6 },
  checkedInTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  checkedInTitle: { fontSize: 14, fontWeight: '700' },
  checkedInTime: { fontSize: 24, fontWeight: '800' },
  checkedInSub: { fontSize: 12, opacity: 0.9 },
  infoBox: { borderRadius: radius.md, padding: 14, gap: 4 },
  infoBoxTitle: { fontSize: 14, fontWeight: '700' },
  infoBoxSub: { fontSize: 12, lineHeight: 18 },
  presensiBtn: {
    minHeight: 50,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
  },
  presensiBtnText: { fontSize: 14, fontWeight: '700' },
  btnDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.975 }] },
  permissionHelp: { fontSize: 12, lineHeight: 18 },
  permissionLabel: { fontSize: 13, fontWeight: '600' },
  permissionInput: {
    minHeight: 92,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 14,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  feedbackBanner: { borderRadius: radius.md, padding: 12 },
  feedbackText: { fontSize: 12, fontWeight: '600', lineHeight: 18 },
});
