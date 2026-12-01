import React, { useMemo } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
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
import { ThemeToggleButton } from '../../components/shared/ThemeToggleButton';
import { useTheme } from '../../context/ThemeContext';
import { formatRupiah, radius, ThemeColors } from '../../theme/tokens';

export default function AslabHomeScreen() {
  const router = useRouter();
  const { authUser, authLoading, logout } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { laboratories, assignments, loading, error, refresh } =
    useLaboratoryManagement();
  const { sessions } = useAttendance();
  const { myInvoices } = useBilling();

  const performLogout = async () => {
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

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || window.confirm('Keluar dari akun Aslab?')) {
        void performLogout();
      }
      return;
    }
    Alert.alert('Keluar dari akun?', 'Anda perlu masuk kembali untuk mengelola laboratorium.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => void performLogout() },
    ]);
  };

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
                <Text style={styles.pageTitle}>Beranda Aslab</Text>
                <Text style={styles.subtitle}>
                  {authUser.name} · Asisten Laboratorium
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

          <View style={styles.navGrid}>
            <Pressable
              onPress={() => router.push('/aslab/laboratorium')}
              style={({ pressed }) => [
                styles.navCard,
                { backgroundColor: colors.yellowSoft },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navTitle}>Kelola Laboratorium</Text>
              <Text style={styles.navDesc}>
                CRUD lab, grace period, denda, distribusi & bulk insert.
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/aslab/dashboard')}
              style={({ pressed }) => [
                styles.navCard,
                { backgroundColor: colors.lavender },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navTitle}>Dashboard & Keuangan</Text>
              <Text style={styles.navDesc}>
                Filter hari/minggu/bulan, riwayat kegiatan & denda ({formatRupiah(metrics.paidTotal)}).
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/maps')}
              style={({ pressed }) => [
                styles.navCard,
                { backgroundColor: colors.sage },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navTitle}>Peta Laboratorium</Text>
              <Text style={styles.navDesc}>
                Pantau persebaran titik koordinat & aktivitas laboratorium.
              </Text>
            </Pressable>

            <View style={[styles.navCard, { backgroundColor: colors.rose }]}>
              <Text style={styles.navTitle}>Status Tagihan Denda</Text>
              <Text style={styles.navDesc}>
                {metrics.unpaidCount} tagihan menunggu pembayaran · Total masuk{' '}
                {formatRupiah(metrics.paidTotal)}.
              </Text>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Status Kegiatan Laboratorium ({laboratories.length})
            </Text>
            <Pressable onPress={refresh}>
              <Text style={styles.refreshLink}>Muat ulang</Text>
            </Pressable>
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
              {laboratories.map((lab) => {
                const labSessions = sessions.filter(
                  (s) =>
                    s.labId === lab.id ||
                    (lab.room && s.room?.toLowerCase() === lab.room.toLowerCase()) ||
                    s.room?.toLowerCase() === lab.name.toLowerCase()
                );
                const active = labSessions.find((s) => s.status === 'open');
                const upcoming = labSessions.find((s) => s.status === 'upcoming');
                return (
                  <Pressable
                    key={lab.id}
                    onPress={() => router.push('/aslab/laboratorium')}
                    style={({ pressed }) => [styles.labCard, pressed && styles.pressed]}
                  >
                    <View style={styles.labHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.labName}>{lab.name}</Text>
                        <Text style={styles.labMeta}>
                          {lab.courseId} · {lab.courseName || '-'}
                        </Text>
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
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  logoutText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  heroBanner: {
    backgroundColor: colors.yellow,
    borderRadius: radius.xl,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroTitle: { fontSize: 18, fontWeight: '700', color: colors.yellowInk },
  heroSub: { fontSize: 13, color: colors.yellowInk, lineHeight: 19 },
  navGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  navCard: {
    width: '48%',
    minHeight: 126,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  navTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  navDesc: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  refreshLink: { fontSize: 12, fontWeight: '700', color: colors.yellow },
  labList: { gap: 12 },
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
