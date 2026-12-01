import React, { useMemo, useState } from 'react';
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
import { useAttendance } from '../../../context/AttendanceContext';
import { useAuth } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import { StatusBadge } from '../../../components/asprak/StatusBadge';
import { formatIndonesianDate } from '../../../components/asprak/SessionCard';
import { StateView } from '../../../components/shared/StateView';
import { formatCheckInTime } from '../riwayat';
import { validateLocation } from '../../../services/location';
import { Laboratory, LocationCheckResult } from '../../../types/location';
import { radius, triggerErrorVibrate } from '../../../theme/tokens';

export default function LocationAttendanceScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { authUser } = useAuth();
  const { colors } = useTheme();
  const { sessions, laboratories, recordAttendance, getAttendanceForStudent } =
    useAttendance();

  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<LocationCheckResult | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const session = sessions.find((item) => item.id === sessionId);
  const laboratory = useMemo<Laboratory | undefined>(
    () =>
      session &&
      laboratories.find(
        (lab) =>
          (session.labId && lab.id === session.labId) ||
          lab.room.toLowerCase() === (session.room ?? '').toLowerCase() ||
          lab.name.toLowerCase() === (session.room ?? '').toLowerCase()
      ),
    [laboratories, session]
  );
  const record = authUser
    ? getAttendanceForStudent(authUser.uid).find(
        (item) => item.sessionId === sessionId
      )
    : undefined;

  const checkLocation = async () => {
    setChecking(true);
    setFeedback(null);
    const locationResult = await validateLocation(laboratory);
    setResult(locationResult);
    if (locationResult.ok && session?.status === 'open' && authUser && !record) {
      const attendance = await recordAttendance(session.id, authUser.uid);
      setFeedback(
        attendance.ok
          ? {
              text: `Presensi berhasil dicatat pada ${formatCheckInTime(attendance.record.checkedInAt)}.`,
              isError: false,
            }
          : { text: `Presensi gagal: ${attendance.reason}.`, isError: true }
      );
    } else if (!locationResult.ok) {
      triggerErrorVibrate();
      setFeedback({ text: locationResult.message, isError: true });
    } else if (record) {
      setFeedback({
        text: 'Anda sudah presensi pada sesi ini.',
        isError: false,
      });
    } else if (session?.status !== 'open') {
      setFeedback({
        text: 'Sesi belum dibuka atau sudah ditutup.',
        isError: true,
      });
    }
    setChecking(false);
  };

  if (!session) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <View style={styles.center}>
          <StateView
            kind="empty"
            title="Sesi tidak ditemukan"
            message="Sesi praktikum ini tidak tersedia."
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isDisabled = checking || !!record || session.status !== 'open';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.row}>
              <Text
                style={[
                  styles.className,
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
            <Text style={[styles.meta, { color: colors.muted }]}>
              {formatIndonesianDate(session.date)} · {session.startTime}–
              {session.endTime} WIB
            </Text>
            <Text style={[styles.meta, { color: colors.muted }]}>
              Lokasi: {laboratory?.name ?? session.room ?? 'Belum ditentukan'}
            </Text>
            {laboratory ? (
              <Text style={[styles.meta, { color: colors.muted }]}>
                Radius presensi: {laboratory.radiusMeters} m
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.heading, { color: colors.ink }]}>
              Pemeriksaan Lokasi GPS
            </Text>
            <Text style={[styles.help, { color: colors.muted }]}>
              {result?.ok
                ? `Dalam radius (${Math.round(result.distanceMeters)} m dari lokasi laboratorium).`
                : result?.message ??
                  'Tekan tombol di bawah untuk memverifikasi lokasi perangkat Anda.'}
            </Text>

            {feedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  {
                    backgroundColor: feedback.isError
                      ? colors.dangerBg
                      : colors.success,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.feedbackText,
                    {
                      color: feedback.isError
                        ? colors.dangerInk
                        : colors.successInk,
                    },
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            ) : null}

            <Pressable
              disabled={isDisabled}
              onPress={checkLocation}
              style={[
                styles.button,
                { backgroundColor: colors.yellow },
                isDisabled && styles.disabled,
              ]}
            >
              {checking ? (
                <ActivityIndicator size="small" color={colors.yellowInk} />
              ) : (
                <Text style={[styles.buttonText, { color: colors.yellowInk }]}>
                  {record
                    ? 'Sudah Presensi'
                    : 'Periksa Lokasi & Presensi'}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => router.back()}
              style={[
                styles.backBtn,
                { backgroundColor: colors.cardAlt, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.backText, { color: colors.ink }]}>
                Kembali ke Detail Sesi
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 28, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 16 },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  className: {
    fontWeight: '700',
    fontSize: 11,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  title: { fontSize: 20, fontWeight: '700' },
  meta: { fontSize: 13, lineHeight: 19 },
  heading: { fontSize: 17, fontWeight: '700' },
  help: { fontSize: 13, lineHeight: 20 },
  feedbackBox: { padding: 13, borderRadius: radius.md },
  feedbackText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  button: {
    minHeight: 50,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
  },
  disabled: { opacity: 0.45 },
  buttonText: { fontWeight: '700', fontSize: 14 },
  backBtn: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  backText: { fontSize: 13, fontWeight: '600' },
  center: { flex: 1, justifyContent: 'center', padding: 24 },
});
