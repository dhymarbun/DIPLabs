import React, { useMemo, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useBilling } from '../../context/BillingContext';
import { useLaboratoryManagement } from '../../context/LaboratoryManagementContext';
import { isAslab } from '../../services/sprint4/role';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { ConfirmActionModal } from '../../components/asprak/ConfirmActionModal';
import { ThemeToggleButton } from '../../components/shared/ThemeToggleButton';
import { useTheme } from '../../context/ThemeContext';
import {
  formatRupiah,
  getGroupedCardRadius,
  pressedFeedback,
  radius,
  ThemeColors,
} from '../../theme/tokens';

export default function AslabHomeScreen() {
  const router = useRouter();
  const { authUser, authLoading, logout } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { laboratories, assignments, loading, error, refresh } =
    useLaboratoryManagement();
  const { sessions } = useAttendance();
  const { myInvoices } = useBilling();

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  const performLogout = async () => {
    setLogoutConfirmOpen(false);
    try {
      await logout();
      router.replace('/auth/login');
    } catch (err) {
      Alert.alert(
        'Logout gagal',
        err instanceof Error ? err.message : 'Silakan coba lagi.'
      );
    }
  };

  const handleLogout = () => setLogoutConfirmOpen(true);

  const metrics = useMemo(() => {
    const praktikanIds = new Set<string>();
    const asprakIds = new Set<string>();
    laboratories.forEach((lab) => {
      lab.participantIds.forEach((id) => praktikanIds.add(id));
      lab.asprakIds.forEach((id) => asprakIds.add(id));
    });
    assignments.forEach((item) => {
      if (item.status === 'rejected') return;
      if (item.role === 'praktikan') praktikanIds.add(item.userId);
      if (item.role === 'asprak') asprakIds.add(item.userId);
    });

    const activeSessions = sessions.filter((s) => s.status === 'open').length;
    const upcomingSessions = sessions.filter((s) => s.status === 'upcoming').length;
    const paidTotal = myInvoices
      .filter((inv) => inv.status === 'paid')
      .reduce((sum, inv) => sum + inv.amount, 0);
    const unpaidCount = myInvoices.filter(
      (inv) => inv.status === 'unpaid' || inv.status === 'pending'
    ).length;

    return {
      labCount: laboratories.length,
      praktikanCount: praktikanIds.size,
      asprakCount: asprakIds.size,
      activeSessions,
      upcomingSessions,
      paidTotal,
      unpaidCount,
    };
  }, [laboratories, assignments, sessions, myInvoices]);

  if (authLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <StateView kind="loading" message="Memuat akun Aslab..." />
        </View>
      </SafeAreaView>
    );
  }

  if (!authUser || !isAslab(authUser.role)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <StateView
            kind="unauthorized"
            title="Akses Khusus Aslab"
            message="Halaman ini hanya dapat diakses oleh akun Asisten Laboratorium (Aslab)."
            actionLabel="Ke Halaman Login"
            onAction={() => router.replace('/auth/login')}
          />
        </View>
      </SafeAreaView>
    );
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
          <View style={styles.topRow}>
            <View style={styles.brandRow}>
              <Image
                source={require('../../../assets/diplabs-logo.png')}
                resizeMode="contain"
                style={styles.logo}
                accessibilityLabel="Logo DIPLabs"
              />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.pageTitle}>
                  {authUser.name}
                </Text>
                <Text numberOfLines={1} style={styles.subtitle}>
                  Asisten Laboratorium
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <ThemeToggleButton compact />
              <Pressable
                onPress={handleLogout}
                style={({ pressed }) => [styles.logoutBtn, pressed && styles.pressed]}
              >
                <Text style={styles.logoutText}>Keluar</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.heroBanner}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.heroTitle}>Ringkasan Laboratorium</Text>
              <Text style={styles.heroSub}>
                {metrics.labCount} laboratorium · {metrics.praktikanCount} praktikan ·{' '}
                {metrics.asprakCount} asprak
              </Text>
              <Text style={styles.heroSub}>
                Sesi aktif: {metrics.activeSessions} · Mendatang: {metrics.upcomingSessions}
              </Text>
            </View>
            <StatusPill
              label={metrics.activeSessions > 0 ? 'Aktif' : 'Standby'}
              tone={metrics.activeSessions > 0 ? 'success' : 'neutral'}
            />
          </View>

          {/* 2-Column Bento Cards (matching Praktikan Beranda) */}
          <View style={styles.bentoRow}>
            <Pressable
              onPress={() => router.push('/aslab/dashboard')}
              style={({ pressed }) => [
                styles.bentoCard,
                {
                  backgroundColor:
                    metrics.unpaidCount > 0 ? colors.rose : colors.sage,
                  borderColor: pressed
                    ? colors.yellow
                    : metrics.unpaidCount > 0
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
                        metrics.unpaidCount > 0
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
                        metrics.unpaidCount > 0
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
                          metrics.unpaidCount > 0
                            ? colors.dangerInk
                            : colors.successInk,
                      },
                    ]}
                  >
                    {metrics.unpaidCount > 0
                      ? `${metrics.unpaidCount} aktif`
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
                        metrics.unpaidCount > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                >
                  Tagihan Denda
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.bentoValue,
                    {
                      color:
                        metrics.unpaidCount > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                >
                  {`${metrics.unpaidCount} menunggu`}
                </Text>
                <Text
                  style={[
                    styles.bentoSub,
                    {
                      color:
                        metrics.unpaidCount > 0
                          ? colors.roseInk
                          : colors.sageInk,
                    },
                  ]}
                >
                  Keuangan →
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/aslab/dashboard')}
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
                  Total Masuk
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.bentoValue, { color: colors.lavenderInk }]}
                >
                  {formatRupiah(metrics.paidTotal)}
                </Text>
                <Text style={[styles.bentoSub, { color: colors.lavenderInk }]}>
                  Dashboard →
                </Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Status Kegiatan Laboratorium ({laboratories.length})
            </Text>
          </View>

          {loading ? (
            <StateView kind="loading" message="Memuat daftar laboratorium dari Firestore..." />
          ) : error ? (
            <StateView
              kind="error"
              title="Gagal memuat laboratorium"
              message={error}
              actionLabel="Coba Lagi"
              onAction={refresh}
            />
          ) : laboratories.length === 0 ? (
            <StateView
              kind="empty"
              title="Belum ada laboratorium"
              message="Tambahkan laboratorium pertama melalui menu Kelola Laboratorium."
              actionLabel="Tambah Laboratorium"
              onAction={() => router.push('/aslab/laboratorium')}
            />
          ) : (
            <View style={styles.labList}>
              {laboratories.map((lab, index) => {
                const labSessions = sessions.filter(
                  (s) =>
                    s.labId === lab.id ||
                    (lab.room && s.room?.toLowerCase() === lab.room.toLowerCase()) ||
                    s.room?.toLowerCase() === lab.name.toLowerCase()
                );
                const active = labSessions.find((s) => s.status === 'open');
                const upcoming = labSessions.find((s) => s.status === 'upcoming');
                return (
                  <View
                    key={lab.id}
                    style={[
                      styles.labCard,
                      getGroupedCardRadius(index, laboratories.length),
                    ]}
                  >
                    <View style={styles.labHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.labName}>{lab.name}</Text>
                        {lab.courseId || lab.courseName ? (
                          <Text style={styles.labMeta}>
                            {[lab.courseId, lab.courseName]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <StatusPill
                        label={active ? 'Berlangsung' : upcoming ? 'Terjadwal' : 'Kosong'}
                        tone={active ? 'success' : upcoming ? 'warning' : 'neutral'}
                      />
                    </View>
                    <Text style={styles.labDetail}>
                      Ruang: {lab.room ?? lab.location ?? '-'} · Radius {lab.radiusMeters} m · Grace{' '}
                      {lab.lateGraceMinutes} mnt · Denda {formatRupiah(lab.lateFeeAmount)}
                    </Text>
                    <Text style={styles.labDetail}>
                      Peserta: {lab.participantIds.length} · Asprak: {lab.asprakIds.length}
                    </Text>
                    {active ? (
                      <Text style={styles.activeText}>
                        Aktif: {active.practicalName} ({active.className}) · {active.startTime}–
                        {active.endTime} WIB
                      </Text>
                    ) : upcoming ? (
                      <Text style={styles.upcomingText}>
                        Berikutnya: {upcoming.practicalName} ({upcoming.date} {upcoming.startTime})
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <ConfirmActionModal
        visible={logoutConfirmOpen}
        title="Keluar dari akun?"
        description="Anda perlu masuk kembali untuk mengelola laboratorium."
        confirmLabel="Keluar"
        confirmTone="danger"
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={performLogout}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  scrollContent: { padding: 20, paddingBottom: 32, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 38, height: 34 },
  pageTitle: { fontSize: 22, fontWeight: '700', color: colors.ink },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 2 },
  logoutBtn: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  logoutText: { fontSize: 12, fontWeight: '700', color: colors.dangerInk },
  heroBanner: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  heroSub: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoCard: {
    flex: 1,
    borderRadius: radius.xl,
    borderWidth: 1,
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
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  bentoSub: {
    fontSize: 12,
    lineHeight: 17,
    opacity: 0.85,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  refreshLink: { fontSize: 12, fontWeight: '700', color: colors.yellow },
  labList: { gap: 3 },
  labCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 6,
  },
  labHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  labName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  labMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  labDetail: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  activeText: { fontSize: 12, fontWeight: '700', color: colors.successInk, marginTop: 2 },
  upcomingText: { fontSize: 12, fontWeight: '600', color: colors.warningInk, marginTop: 2 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.975 }] },
});
