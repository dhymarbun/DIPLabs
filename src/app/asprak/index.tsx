import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { SessionCard } from '../../components/asprak/SessionCard';
import { ConfirmActionModal } from '../../components/asprak/ConfirmActionModal';
import { useAuth } from '../../context/AuthContext';
import { useAttendance } from '../../context/AttendanceContext';
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { ThemeToggleButton } from '../../components/shared/ThemeToggleButton';
import { SessionStatus } from '../../types/attendance';
import { pressedFeedback, radius, ThemeColors } from '../../theme/tokens';

const ASPRAK_ICONS = {
  calendar: require('../../../assets/icons/calendar-card.png'),
  file: require('../../../assets/icons/file-card.png'),
};

type FilterType = 'all' | SessionStatus;

const FILTER_OPTIONS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'open', label: 'Dibuka' },
  { key: 'upcoming', label: 'Belum Dibuka' },
  { key: 'closed', label: 'Ditutup' },
];

export default function AsistenScheduleScreen() {
  const router = useRouter();
  const { authUser, authLoading, logout } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const {
    sessions,
    sessionsLoading,
    attendanceError,
    getAttendanceForSession,
    seedInitialData,
  } = useAttendance();
  const { pendingPermissions } = usePermissions();

  const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');
  const [seeding, setSeeding] = useState<boolean>(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  };

  const filteredSessions = useMemo(() => {
    if (selectedFilter === 'all') return sessions;
    return sessions.filter((s) => s.status === selectedFilter);
  }, [sessions, selectedFilter]);

  const handleLogout = () => setLogoutConfirmOpen(true);

  const confirmLogout = async () => {
    setLogoutConfirmOpen(false);
    try {
      await logout();
      router.replace('/auth/login');
    } catch (error) {
      Alert.alert(
        'Logout gagal',
        error instanceof Error ? error.message : 'Coba lagi.'
      );
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialData();
    } finally {
      setSeeding(false);
    }
  };

  if (authLoading) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.yellow} />
          <Text style={styles.loadingText}>Memuat data akun...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!authUser) {
    return null;
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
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
          {/* Unified Header */}
          <View style={styles.brandHeader}>
            <Image
              source={require('../../../assets/diplabs-logo.png')}
              resizeMode="contain"
              style={styles.headerLogo}
              accessibilityLabel="Logo DIPLabs"
            />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.greeting}>
                {authUser.name}
              </Text>
              <Text numberOfLines={1} style={styles.profileSub}>
                {[authUser.className, authUser.nim ?? authUser.email]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            <View style={styles.headerActions}>
              <ThemeToggleButton compact />
              <Pressable
                onPress={handleLogout}
                style={({ pressed }) => [
                  styles.logoutBtn,
                  pressed && pressedFeedback,
                ]}
              >
                <Text style={styles.logoutBtnText}>Keluar</Text>
              </Pressable>
            </View>
          </View>

          {/* Compact Quick-Action Tiles (Android Quick Settings style) */}
          <View style={styles.featureRow}>
            <Pressable
              onPress={() => router.push('/asprak/praktikum')}
              style={({ pressed }) => [
                styles.featureTile,
                {
                  backgroundColor: colors.card,
                  borderColor: pressed ? colors.yellow : colors.border,
                },
                pressed && pressedFeedback,
              ]}
            >
              <View
                style={[styles.tileIconBox, { backgroundColor: colors.sage }]}
              >
                <Image
                  source={ASPRAK_ICONS.calendar}
                  resizeMode="contain"
                  style={[styles.tileIcon, { tintColor: colors.sageInk }]}
                />
              </View>
              <View style={styles.tileTextWrap}>
                <Text
                  numberOfLines={1}
                  style={[styles.tileTitle, { color: colors.ink }]}
                >
                  Praktikum
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.tileSub, { color: colors.muted }]}
                >
                  {sessions.length} sesi
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/asprak/izin')}
              style={({ pressed }) => [
                styles.featureTile,
                {
                  backgroundColor: colors.card,
                  borderColor: pressed ? colors.yellow : colors.border,
                },
                pressed && pressedFeedback,
              ]}
            >
              <View
                style={[
                  styles.tileIconBox,
                  { backgroundColor: colors.lavender },
                ]}
              >
                <Image
                  source={ASPRAK_ICONS.file}
                  resizeMode="contain"
                  style={[styles.tileIcon, { tintColor: colors.lavenderInk }]}
                />
                {pendingPermissions.length > 0 ? (
                  <View
                    style={[
                      styles.tileRedBadge,
                      { backgroundColor: colors.danger },
                    ]}
                  >
                    <Text style={styles.tileRedBadgeText}>
                      {pendingPermissions.length > 9
                        ? '9+'
                        : pendingPermissions.length}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.tileTextWrap}>
                <Text
                  numberOfLines={1}
                  style={[styles.tileTitle, { color: colors.ink }]}
                >
                  Daftar Izin
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tileSub,
                    {
                      color:
                        pendingPermissions.length > 0
                          ? colors.dangerInk
                          : colors.muted,
                      fontWeight:
                        pendingPermissions.length > 0 ? '700' : '500',
                    },
                  ]}
                >
                  {pendingPermissions.length} menunggu
                </Text>
              </View>
            </Pressable>
          </View>

          {attendanceError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{attendanceError}</Text>
            </View>
          ) : null}

          {/* Unified Segmented Pill Filter */}
          <View style={styles.filterTrack}>
            {FILTER_OPTIONS.map((item) => {
              const isActive = selectedFilter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setSelectedFilter(item.key)}
                  style={({ pressed }) => [
                    styles.filterSegment,
                    isActive && {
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
                      styles.filterChipText,
                      isActive && {
                        color: isDark
                          ? colors.yellowSoftInk
                          : colors.yellowInk,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Session List */}
          {sessionsLoading ? (
            <View style={styles.emptyState}>
              <ActivityIndicator size="small" color={colors.yellow} />
              <Text style={[styles.emptySubtitle, { marginTop: 8 }]}>
                Memuat jadwal sesi dari Firestore...
              </Text>
            </View>
          ) : filteredSessions.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Belum ada jadwal sesi</Text>
              <Text style={styles.emptySubtitle}>
                {selectedFilter === 'all'
                  ? 'Tambahkan sesi melalui menu Kelola Praktikum atau muat data contoh.'
                  : 'Tidak ada sesi untuk filter yang dipilih.'}
              </Text>
              {selectedFilter === 'all' && sessions.length === 0 ? (
                <Pressable
                  onPress={handleSeed}
                  disabled={seeding}
                  style={({ pressed }) => [
                    styles.seedBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.seedBtnText}>
                    {seeding ? 'Menyimpan...' : '+ Isi Contoh Jadwal Awal'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={{ gap: 3 }}>
              {filteredSessions.map((session, index) => {
                const records = getAttendanceForSession(session.id);
                return (
                  <SessionCard
                    key={session.id}
                    session={session}
                    attendanceCount={records.length}
                    groupPosition={{ index, total: filteredSessions.length }}
                    onPress={() => router.push(`/asprak/${session.id}`)}
                  />
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <ConfirmActionModal
        visible={logoutConfirmOpen}
        title="Keluar dari akun?"
        description="Anda perlu masuk kembali untuk mengelola sesi dan izin praktikum."
        confirmLabel="Keluar"
        confirmTone="danger"
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={confirmLogout}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 13, color: colors.muted },
  guardTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  guardSub: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  primaryBtn: { backgroundColor: colors.yellow, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, marginTop: 6 },
  primaryBtnText: { color: colors.yellowInk, fontSize: 13, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontSize: 22, lineHeight: 27, letterSpacing: -0.3, fontWeight: '700', color: colors.ink },
  profileSub: { fontSize: 12, color: colors.muted, marginTop: 2, fontWeight: '500' },
  logoutBtn: { backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: colors.danger, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999 },
  logoutBtnText: { fontSize: 12, fontWeight: '700', color: colors.dangerInk },
  featureRow: { flexDirection: 'row', gap: 10 },
  featureTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  tileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tileRedBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileRedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  tileIcon: { width: 22, height: 22 },
  tileTextWrap: { flex: 1, gap: 2 },
  tileTitle: { fontSize: 14, fontWeight: '700' },
  tileSub: { fontSize: 12, fontWeight: '500' },
  quickNavRow: { flexDirection: 'row', gap: 10 },
  quickNavCard: { flex: 1, backgroundColor: colors.yellowSoft, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.border },
  quickNavHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quickNavTitle: { fontSize: 14, fontWeight: '700', color: colors.yellowSoftInk },
  quickNavSub: { fontSize: 12, color: colors.muted, marginTop: 4 },
  badgePending: { backgroundColor: colors.yellow, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  badgePendingText: { color: colors.yellowInk, fontSize: 11, fontWeight: '700' },
  errorBanner: { backgroundColor: colors.dangerBg, borderColor: colors.danger, borderWidth: 1, borderRadius: 14, padding: 12 },
  errorBannerText: { color: colors.dangerInk, fontSize: 12 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.975 }] },
  filterTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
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
  filterChipText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  emptyState: { backgroundColor: colors.card, borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  emptySubtitle: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  pageTitle: { color: colors.ink, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  brandHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerLogo: { width: 38, height: 34 },
  seedBtn: { marginTop: 14, backgroundColor: colors.sage, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  seedBtnText: { color: colors.sageInk, fontSize: 13, fontWeight: '700' },
});
