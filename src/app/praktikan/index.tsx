import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRouter } from 'expo-router';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useBilling } from '../../context/BillingContext';
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { StatusBadge } from '../../components/asprak/StatusBadge';
import { ThemeToggleButton } from '../../components/shared/ThemeToggleButton';
import { formatRupiah, pressedFeedback, radius } from '../../theme/tokens';

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function PraktikanHomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const {
    currentUser,
    sessions,
    sessionsLoading,
    attendanceError,
    getAttendanceForStudent,
  } = useAttendance();
  const { logout } = useAuth();
  const { myInvoices } = useBilling();
  const { colors } = useTheme();
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const isPraktikan = currentUser?.role === 'praktikan';

  const handleLogout = () =>
    Alert.alert(
      'Keluar dari akun?',
      'Anda perlu masuk kembali untuk melihat data presensi.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            try {
              await logout();
              router.replace('/auth/login');
            } catch (error) {
              Alert.alert(
                'Logout gagal',
                error instanceof Error ? error.message : 'Coba lagi.'
              );
            } finally {
              setLoggingOut(false);
            }
          },
        },
      ]
    );

  const baseSessions = useMemo(() => {
    if (!isPraktikan || !currentUser) return [];
    return sessions.filter(
      (session) => session.participantIds?.includes(currentUser.id) ?? false
    );
  }, [isPraktikan, currentUser, sessions]);

  const myRecords = useMemo(() => {
    if (!isPraktikan || !currentUser) return [];
    return getAttendanceForStudent(currentUser.id);
  }, [isPraktikan, currentUser, getAttendanceForStudent]);

  const attendedSessionIds = useMemo(
    () => new Set(myRecords.map((r) => r.sessionId)),
    [myRecords]
  );

  const todayIso = getTodayLocalIso();

  const openSessions = useMemo(
    () => baseSessions.filter((s) => s.status === 'open'),
    [baseSessions]
  );

  const todaySessions = useMemo(
    () => baseSessions.filter((s) => s.date === todayIso),
    [baseSessions, todayIso]
  );

  const unpaidSummary = useMemo(() => {
    const unpaid = myInvoices.filter(
      (inv) =>
        inv.status === 'unpaid' ||
        inv.status === 'pending' ||
        inv.status === 'failed'
    );
    const total = unpaid.reduce((sum, inv) => sum + inv.amount, 0);
    return { count: unpaid.length, total };
  }, [myInvoices]);

  if (!isPraktikan || !currentUser) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.safeArea, { backgroundColor: colors.canvas }]}
      >
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Masuk sebagai praktikan"
            message="Pilih akun praktikan terlebih dahulu untuk melihat jadwal dan melakukan presensi."
            actionLabel="Pilih Akun"
            onAction={() => router.replace('/')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const primaryOpenSession = openSessions[0];
  const isPrimaryAttended = primaryOpenSession
    ? attendedSessionIds.has(primaryOpenSession.id)
    : false;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.canvas }]}
    >
      <ScrollView
        contentContainerStyle={styles.dashboardContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.dashboardHeader}>
            <View style={styles.brandGreeting}>
              <Image
                source={require('../../../assets/diplabs-logo.png')}
                resizeMode="contain"
                style={styles.headerLogo}
                accessibilityLabel="Logo DIPLabs"
              />
              <View style={styles.flexOne}>
                <Text style={[styles.greeting, { color: colors.ink }]}>
                  Selamat Pagi,{'\n'}
                  {currentUser.name.split(' ')[0]}!
                </Text>
                {currentUser.className || currentUser.nim ? (
                  <Text style={[styles.subGreeting, { color: colors.muted }]}>
                    {[currentUser.className, currentUser.nim]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.headerActions}>
              <ThemeToggleButton compact />
              <Pressable
                onPress={handleLogout}
                disabled={loggingOut}
                style={({ pressed }) => [
                  styles.logoutAction,
                  {
                    backgroundColor: colors.card,
                    borderColor: pressed ? colors.yellow : colors.border,
                  },
                  (pressed || loggingOut) && pressedFeedback,
                ]}
              >
                <Text style={[styles.logoutActionText, { color: colors.ink }]}>
                  {loggingOut ? '...' : 'Keluar'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Hero Banner: Sesi Sedang Dibuka */}
          <Pressable
            style={({ pressed }) => [
              styles.heroCard,
              { backgroundColor: colors.yellow },
              pressed && pressedFeedback,
            ]}
            onPress={() =>
              primaryOpenSession
                ? router.push(`/praktikan/${primaryOpenSession.id}`)
                : router.push('/praktikan/jadwal')
            }
          >
            <View style={styles.heroTopRow}>
              <View
                style={[
                  styles.heroPill,
                  { backgroundColor: colors.yellowInk },
                ]}
              >
                <Text style={styles.heroPillText}>
                  {primaryOpenSession ? 'SESI DIBUKA' : 'STATUS PRESENSI'}
                </Text>
              </View>
              {openSessions.length > 1 ? (
                <Text style={[styles.heroExtra, { color: colors.yellowInk }]}>
                  +{openSessions.length - 1} lainnya
                </Text>
              ) : null}
            </View>

            <Text style={[styles.heroTitle, { color: colors.yellowInk }]}>
              {primaryOpenSession
                ? primaryOpenSession.practicalName
                : 'Belum ada sesi dibuka saat ini'}
            </Text>
            {primaryOpenSession ? (
              <Text style={[styles.heroSummary, { color: colors.yellowInk }]}>
                {`${primaryOpenSession.className} · ${primaryOpenSession.startTime}–${primaryOpenSession.endTime} WIB${primaryOpenSession.room ? ` · ${primaryOpenSession.room}` : ''}`}
              </Text>
            ) : null}

            <View style={styles.heroFooter}>
              <Text style={[styles.heroCta, { color: colors.yellowInk }]}>
                {primaryOpenSession
                  ? isPrimaryAttended
                    ? 'Sudah Presensi ✓ · Lihat Detail →'
                    : 'Presensi Sekarang →'
                  : 'Lihat Semua Jadwal →'}
              </Text>
            </View>
          </Pressable>

          {/* Tagihan & Denda Card */}
          <Pressable
            onPress={() => router.push('/praktikan/tagihan')}
            style={({ pressed }) => [
              styles.billingCard,
              {
                backgroundColor: colors.card,
                borderColor: pressed
                  ? colors.yellow
                  : unpaidSummary.count > 0
                    ? colors.danger
                    : colors.border,
              },
              pressed && pressedFeedback,
            ]}
          >
            <View style={styles.flexOne}>
              <Text style={[styles.billingLabel, { color: colors.muted }]}>
                Tagihan & Denda
              </Text>
              <Text style={[styles.billingAmount, { color: colors.ink }]}>
                {formatRupiah(unpaidSummary.total)}
              </Text>
              <Text style={[styles.billingSub, { color: colors.muted }]}>
                {unpaidSummary.count > 0
                  ? `${unpaidSummary.count} tagihan keterlambatan perlu dibayar`
                  : 'Tidak ada tagihan denda aktif saat ini'}
              </Text>
            </View>
            <View
              style={[
                styles.billingBadge,
                {
                  backgroundColor:
                    unpaidSummary.count > 0 ? colors.dangerBg : colors.success,
                },
              ]}
            >
              <Text
                style={[
                  styles.billingBadgeText,
                  {
                    color:
                      unpaidSummary.count > 0
                        ? colors.dangerInk
                        : colors.successInk,
                  },
                ]}
              >
                {unpaidSummary.count > 0 ? 'Bayar →' : 'Aman'}
              </Text>
            </View>
          </Pressable>

          {/* Sesi Hari Ini */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                Sesi Hari Ini ({todaySessions.length})
              </Text>
              <Pressable onPress={() => router.push('/praktikan/jadwal')}>
                <Text style={[styles.sectionLink, { color: colors.yellow }]}>
                  Semua Jadwal →
                </Text>
              </Pressable>
            </View>

            {sessionsLoading ? (
              <StateView
                kind="loading"
                title="Memuat sesi hari ini..."
                message="Mengambil jadwal praktikum Anda."
              />
            ) : attendanceError ? (
              <StateView
                kind="error"
                title="Jadwal tidak dapat dimuat"
                message={attendanceError}
              />
            ) : todaySessions.length === 0 ? (
              <View
                style={[
                  styles.emptyTodayCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.emptyTodayTitle, { color: colors.ink }]}>
                  Tidak ada jadwal praktikum hari ini
                </Text>
                <Text style={[styles.emptyTodaySub, { color: colors.muted }]}>
                  Total {baseSessions.length} sesi terdaftar di kelas Anda. Cek
                  tab Jadwal untuk sesi mendatang.
                </Text>
              </View>
            ) : (
              <View style={styles.sessionList}>
                {todaySessions.map((session) => {
                  const isAttended = attendedSessionIds.has(session.id);
                  return (
                    <Pressable
                      key={session.id}
                      onPress={() => router.push(`/praktikan/${session.id}`)}
                      style={({ pressed }) => [
                        styles.sessionCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: pressed ? colors.yellow : colors.border,
                        },
                        pressed && pressedFeedback,
                      ]}
                    >
                      <View style={styles.sessionTop}>
                        <Text
                          style={[
                            styles.classTag,
                            {
                              backgroundColor: colors.sage,
                              color: colors.sageInk,
                            },
                          ]}
                        >
                          {session.className}
                        </Text>
                        <StatusBadge status={session.status} size="sm" />
                      </View>
                      <Text
                        style={[styles.sessionTitle, { color: colors.ink }]}
                      >
                        {session.practicalName}
                      </Text>
                      <Text
                        style={[styles.sessionMeta, { color: colors.muted }]}
                      >
                        {session.startTime}–{session.endTime} WIB
                        {session.room ? ` · ${session.room}` : ''}
                      </Text>
                      <View
                        style={[
                          styles.sessionFooter,
                          { borderTopColor: colors.border },
                        ]}
                      >
                        {isAttended ? (
                          <StatusPill label="Sudah Presensi" tone="success" />
                        ) : session.status === 'open' ? (
                          <StatusPill label="Belum Presensi" tone="warning" />
                        ) : (
                          <Text
                            style={[
                              styles.sessionFooterMuted,
                              { color: colors.muted },
                            ]}
                          >
                            {session.status === 'closed'
                              ? 'Presensi berakhir'
                              : 'Belum dibuka'}
                          </Text>
                        )}
                        <Text
                          style={[
                            styles.sessionDetailLink,
                            { color: colors.yellow },
                          ]}
                        >
                          Detail →
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Compact Riwayat Presensi shortcut (not in bottom tabs) */}
          <Pressable
            onPress={() => router.push('/praktikan/riwayat')}
            style={({ pressed }) => [
              styles.historyCard,
              {
                backgroundColor: colors.lavender,
                borderColor: pressed ? colors.yellow : colors.border,
              },
              pressed && pressedFeedback,
            ]}
          >
            <View style={styles.flexOne}>
              <Text
                style={[styles.historyTitle, { color: colors.lavenderInk }]}
              >
                Riwayat Presensi
              </Text>
              <Text style={[styles.historySub, { color: colors.lavenderInk }]}>
                {myRecords.length} catatan kehadiran tersimpan
              </Text>
            </View>
            <Text style={[styles.historyLink, { color: colors.lavenderInk }]}>
              Lihat →
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  guardWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  dashboardContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 640,
    gap: 16,
  },
  dashboardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandGreeting: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  headerLogo: {
    width: 38,
    height: 34,
    marginTop: 4,
  },
  flexOne: {
    flex: 1,
  },
  greeting: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    fontWeight: '700',
  },
  subGreeting: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoutAction: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  logoutActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroCard: {
    padding: 20,
    borderRadius: radius.xl,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroExtra: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  heroSummary: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    opacity: 0.9,
  },
  heroFooter: {
    marginTop: 6,
  },
  heroCta: {
    fontSize: 13,
    fontWeight: '800',
  },
  billingCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  billingLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  billingAmount: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  billingSub: {
    fontSize: 12,
    marginTop: 3,
  },
  billingBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  billingBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyTodayCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 4,
  },
  emptyTodayTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyTodaySub: {
    fontSize: 12,
    lineHeight: 18,
  },
  sessionList: {
    gap: 12,
  },
  sessionCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  classTag: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  sessionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  sessionMeta: {
    fontSize: 13,
  },
  sessionFooter: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionFooterMuted: {
    fontSize: 12,
    fontWeight: '600',
  },
  sessionDetailLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  historyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  historyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  historySub: {
    fontSize: 12,
    marginTop: 2,
    opacity: 0.9,
  },
  historyLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.975 }],
  },
});
