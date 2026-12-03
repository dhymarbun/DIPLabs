import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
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
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { StatusBadge } from '../../components/asprak/StatusBadge';
import { ConfirmActionModal } from '../../components/asprak/ConfirmActionModal';
import { ThemeToggleButton } from '../../components/shared/ThemeToggleButton';
import {
  formatRupiah,
  getGroupedCardRadius,
  pressedFeedback,
  radius,
} from '../../theme/tokens';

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
  const { myInvoices, refresh: refreshBilling } = useBilling();
  const { myPermissions } = usePermissions();
  const { colors } = useTheme();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    refreshBilling();
    setTimeout(() => setRefreshing(false), 600);
  };

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const isPraktikan = currentUser?.role === 'praktikan';

  const handleLogout = () => setLogoutConfirmOpen(true);

  const confirmLogout = async () => {
    setLogoutConfirmOpen(false);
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
  };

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

  const activePermissionBySession = useMemo(() => {
    const map = new Map<string, 'approved' | 'pending'>();
    for (const p of myPermissions) {
      if (p.status === 'approved') {
        map.set(p.sessionId, 'approved');
      } else if (p.status === 'pending' && !map.has(p.sessionId)) {
        map.set(p.sessionId, 'pending');
      }
    }
    return map;
  }, [myPermissions]);

  const totalHistoryCount = useMemo(() => {
    const seen = new Set(myRecords.map((r) => r.sessionId));
    for (const p of myPermissions) {
      if (p.status === 'approved') {
        seen.add(p.sessionId);
      }
    }
    return seen.size;
  }, [myRecords, myPermissions]);

  const todayIso = getTodayLocalIso();

  const openSessions = useMemo(() => {
    return baseSessions
      .filter((s) => s.status === 'open')
      .sort((a, b) => {
        const aPending =
          !attendedSessionIds.has(a.id) && !activePermissionBySession.has(a.id)
            ? 0
            : 1;
        const bPending =
          !attendedSessionIds.has(b.id) && !activePermissionBySession.has(b.id)
            ? 0
            : 1;
        if (aPending !== bPending) return aPending - bPending;
        return `${b.date}T${b.startTime}`.localeCompare(`${a.date}T${a.startTime}`);
      });
  }, [baseSessions, attendedSessionIds, activePermissionBySession]);

  const todaySessions = useMemo(() => {
    const now = new Date();
    const nowHHmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const rankOf = (s: (typeof baseSessions)[number]) => {
      if (s.status === 'open') {
        const done =
          attendedSessionIds.has(s.id) || activePermissionBySession.has(s.id);
        return done ? 1 : 0;
      }
      if (s.status === 'upcoming') return 2;
      return 3;
    };

    return baseSessions
      .filter((s) => {
        if (s.date !== todayIso) return false;
        if (s.status === 'open') return true;
        if (s.endTime && s.endTime <= nowHHmm) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = rankOf(a) - rankOf(b);
        if (diff !== 0) return diff;
        return b.startTime.localeCompare(a.startTime);
      });
  }, [baseSessions, todayIso, attendedSessionIds, activePermissionBySession]);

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
                <Text
                  numberOfLines={1}
                  style={[styles.greeting, { color: colors.ink }]}
                >
                  {currentUser.name}
                </Text>
                {currentUser.className || currentUser.nim ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.subGreeting, { color: colors.muted }]}
                  >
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
                    backgroundColor: colors.dangerBg,
                    borderColor: colors.danger,
                  },
                  (pressed || loggingOut) && pressedFeedback,
                ]}
              >
                <Text style={[styles.logoutActionText, { color: colors.dangerInk }]}>
                  {loggingOut ? '...' : 'Keluar'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Hero Banner: Presensi Sesi */}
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
            <View style={styles.heroTextCol}>
              <Text style={[styles.heroTitle, { color: colors.yellowInk }]}>
                Presensi Sesi
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.heroSummary, { color: colors.yellowInk }]}
              >
                {primaryOpenSession
                  ? `${primaryOpenSession.practicalName} · ${primaryOpenSession.startTime} WIB`
                  : 'Belum ada sesi dibuka saat ini'}
              </Text>
            </View>
            <Image
              source={require('../../../assets/icons/calendar-banner.png')}
              resizeMode="contain"
              style={[styles.heroIcon, { tintColor: colors.yellowInk }]}
            />
          </Pressable>

          {/* 2-Column Bento Cards: Tagihan & Denda + Riwayat Presensi */}
          <View style={styles.bentoRow}>
            <Pressable
              onPress={() => router.push('/praktikan/tagihan')}
              style={({ pressed }) => [
                styles.bentoCard,
                {
                  backgroundColor:
                    unpaidSummary.count > 0 ? colors.rose : colors.sage,
                  borderColor: pressed
                    ? colors.yellow
                    : unpaidSummary.count > 0
                      ? colors.danger
                      : colors.border,
                },
                pressed && pressedFeedback,
              ]}
            >
              <View style={styles.bentoTop}>
                <Image
                  source={require('../../../assets/icons/file-card.png')}
                  resizeMode="contain"
                  style={[
                    styles.bentoIcon,
                    {
                      tintColor:
                        unpaidSummary.count > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bentoPill,
                    {
                      backgroundColor:
                        unpaidSummary.count > 0
                          ? colors.dangerBg
                          : colors.success,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.bentoPillText,
                      {
                        color:
                          unpaidSummary.count > 0
                            ? colors.dangerInk
                            : colors.successInk,
                      },
                    ]}
                  >
                    {unpaidSummary.count > 0
                      ? `${unpaidSummary.count} belum lunas`
                      : 'Aman'}
                  </Text>
                </View>
              </View>

              <View style={styles.bentoBody}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.bentoTitle,
                    {
                      color:
                        unpaidSummary.count > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                >
                  Tagihan & Denda
                </Text>
                <Text
                  style={[
                    styles.bentoValue,
                    {
                      color:
                        unpaidSummary.count > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                >
                  {formatRupiah(unpaidSummary.total)}
                </Text>
                <Text
                  style={[
                    styles.bentoSub,
                    {
                      color:
                        unpaidSummary.count > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                >
                  {unpaidSummary.count > 0
                    ? 'Perlu segera dibayar.'
                    : 'Tidak ada denda aktif.'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/praktikan/riwayat')}
              style={({ pressed }) => [
                styles.bentoCard,
                {
                  backgroundColor: colors.lavender,
                  borderColor: pressed ? colors.yellow : colors.border,
                },
                pressed && pressedFeedback,
              ]}
            >
              <View style={styles.bentoTop}>
                <Image
                  source={require('../../../assets/icons/history-card.png')}
                  resizeMode="contain"
                  style={[styles.bentoIcon, { tintColor: colors.lavenderInk }]}
                />
              </View>

              <View style={styles.bentoBody}>
                <Text
                  numberOfLines={1}
                  style={[styles.bentoTitle, { color: colors.lavenderInk }]}
                >
                  Riwayat Presensi
                </Text>
                <Text
                  style={[styles.bentoValue, { color: colors.lavenderInk }]}
                >
                  {`${totalHistoryCount} tercatat`}
                </Text>
                <Text style={[styles.bentoSub, { color: colors.lavenderInk }]}>
                  Riwayat →
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Sesi Hari Ini (below the Bento cards) */}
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
                {todaySessions.map((session, index) => {
                  const isAttended = attendedSessionIds.has(session.id);
                  const activePerm = activePermissionBySession.get(session.id);
                  const statusText =
                    session.status === 'open'
                      ? 'Dibuka'
                      : session.status === 'upcoming'
                        ? 'Belum Dibuka'
                        : 'Ditutup';
                  const statusColor =
                    session.status === 'open'
                      ? colors.successInk
                      : session.status === 'upcoming'
                        ? colors.warningInk
                        : colors.muted;
                  const presenceText = isAttended
                    ? 'Sudah Presensi'
                    : activePerm === 'approved'
                      ? 'Izin'
                      : activePerm === 'pending'
                        ? 'Izin Menunggu'
                        : session.status === 'open'
                          ? 'Belum Presensi'
                          : null;
                  const presenceColor = isAttended
                    ? colors.successInk
                    : activePerm
                      ? colors.lavenderInk
                      : colors.warningInk;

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
                        getGroupedCardRadius(index, todaySessions.length),
                        pressed && pressedFeedback,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.sessionInlineMeta, { color: colors.muted }]}
                      >
                        <Text style={{ color: colors.ink, fontWeight: '700' }}>
                          {session.className}
                        </Text>
                        {' · '}
                        <Text style={{ color: statusColor, fontWeight: '700' }}>
                          {statusText}
                        </Text>
                        {presenceText ? (
                          <>
                            {' · '}
                            <Text
                              style={{ color: presenceColor, fontWeight: '700' }}
                            >
                              {presenceText}
                            </Text>
                          </>
                        ) : null}
                      </Text>

                      <Text
                        style={[styles.sessionTitle, { color: colors.ink }]}
                      >
                        {session.practicalName}
                      </Text>

                      <View style={styles.sessionBottomRow}>
                        <Text
                          numberOfLines={1}
                          style={[styles.sessionMeta, { color: colors.muted }]}
                        >
                          {session.startTime}–{session.endTime} WIB
                          {session.room ? ` · ${session.room}` : ''}
                        </Text>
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
        </View>
      </ScrollView>

      <ConfirmActionModal
        visible={logoutConfirmOpen}
        title="Keluar dari akun?"
        description="Anda perlu masuk kembali untuk melihat jadwal dan data presensi."
        confirmLabel="Keluar"
        confirmTone="danger"
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={confirmLogout}
      />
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandGreeting: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerLogo: {
    width: 38,
    height: 34,
  },
  flexOne: {
    flex: 1,
  },
  greeting: {
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.3,
    fontWeight: '700',
  },
  subGreeting: {
    fontSize: 12,
    marginTop: 2,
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
    paddingHorizontal: 22,
    paddingVertical: 22,
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  heroTextCol: {
    flex: 1,
    gap: 6,
  },
  heroTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '700',
  },
  heroSummary: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    opacity: 0.9,
  },
  heroIcon: {
    width: 28,
    height: 28,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoCard: {
    flex: 1,
    borderRadius: radius.xl,
    padding: 18,
    gap: 14,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bentoIcon: {
    width: 24,
    height: 24,
  },
  bentoPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  bentoPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bentoBody: {
    gap: 4,
  },
  bentoTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    opacity: 0.85,
  },
  bentoValue: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  bentoSub: {
    fontSize: 12,
    lineHeight: 17,
    opacity: 0.85,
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
    gap: 2,
  },
  sessionCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 5,
  },
  sessionInlineMeta: {
    fontSize: 12,
    lineHeight: 17,
  },
  sessionBottomRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
