import React, { useMemo, useState } from 'react';
import {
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
import { StatusPill, type PillTone } from '../../components/shared/StatusPill';
import { useTheme } from '../../context/ThemeContext';
import type { FineInvoiceStatus } from '../../types/sprint4';
import {
  formatRupiah,
  formatTimestampWIB,
  pressedFeedback,
  radius,
  ThemeColors,
} from '../../theme/tokens';

type TimeFilter = 'day' | 'week' | 'month';

const FILTER_OPTIONS: { key: TimeFilter; label: string }[] = [
  { key: 'day', label: 'Hari Ini' },
  { key: 'week', label: '7 Hari' },
  { key: 'month', label: '30 Hari' },
];

function isWithinRange(isoOrDate: string | undefined, filter: TimeFilter): boolean {
  if (!isoOrDate) return false;
  const parsed = new Date(isoOrDate.length === 10 ? `${isoOrDate}T00:00:00+07:00` : isoOrDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  const diffMs = Math.abs(now.getTime() - parsed.getTime());
  const oneDay = 24 * 60 * 60 * 1000;
  if (filter === 'day') {
    return now.toDateString() === parsed.toDateString() || diffMs <= oneDay;
  }
  if (filter === 'week') return diffMs <= 7 * oneDay;
  return diffMs <= 31 * oneDay;
}

function invoiceTone(status: FineInvoiceStatus): PillTone {
  if (status === 'paid') return 'success';
  if (status === 'waived') return 'lavender';
  if (status === 'failed') return 'danger';
  return 'warning';
}

export default function AslabOperationalDashboardScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { authUser } = useAuth();
  const { laboratories, assignments, loading, error, refresh } =
    useLaboratoryManagement();
  const { sessions, sessionsLoading } = useAttendance();
  const { myInvoices, invoiceLoading, invoiceError, refresh: refreshBilling } =
    useBilling();

  const [period, setPeriod] = useState<TimeFilter>('month');

  const filteredSessions = useMemo(
    () => sessions.filter((s) => isWithinRange(s.date, period)),
    [sessions, period]
  );

  const filteredInvoices = useMemo(
    () => myInvoices.filter((inv) => isWithinRange(inv.createdAt, period)),
    [myInvoices, period]
  );

  const stats = useMemo(() => {
    const uniqueStudents = new Set<string>();
    laboratories.forEach((l) => l.participantIds.forEach((id) => uniqueStudents.add(id)));
    assignments.forEach((a) => {
      if (a.role === 'praktikan' && a.status !== 'rejected') uniqueStudents.add(a.userId);
    });

    const sumByStatus = (status: FineInvoiceStatus) =>
      filteredInvoices
        .filter((i) => i.status === status)
        .reduce((acc, i) => acc + i.amount, 0);

    return {
      labCount: laboratories.length,
      studentCount: uniqueStudents.size,
      activeSessions: filteredSessions.filter((s) => s.status === 'open'),
      upcomingSessions: filteredSessions.filter((s) => s.status === 'upcoming'),
      closedSessions: filteredSessions.filter((s) => s.status === 'closed'),
      paidTotal: sumByStatus('paid'),
      pendingTotal: sumByStatus('pending') + sumByStatus('unpaid'),
      failedTotal: sumByStatus('failed'),
      waivedTotal: sumByStatus('waived'),
    };
  }, [laboratories, assignments, filteredSessions, filteredInvoices]);

  if (!authUser || !isAslab(authUser.role)) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.centered}>
          <StateView
            kind="unauthorized"
            title="Akses Khusus Aslab"
            message="Hanya Asisten Laboratorium yang dapat melihat dashboard operasional & keuangan."
            actionLabel="Kembali"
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
          <View style={styles.headerRow}>
            <Text style={[styles.title, { flex: 1 }]}>Dashboard Aslab</Text>
            <Pressable
              onPress={() => {
                refresh();
                refreshBilling();
              }}
              accessibilityRole="button"
              accessibilityLabel="Segarkan data"
              style={({ pressed }) => [
                styles.refreshBtn,
                pressed && pressedFeedback,
              ]}
            >
              <Text style={styles.refreshIcon}>↻</Text>
            </Pressable>
          </View>

          <View style={styles.filterTrack}>
            {FILTER_OPTIONS.map((opt) => {
              const active = period === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setPeriod(opt.key)}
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
                    style={[
                      styles.filterChipText,
                      active && {
                        color: isDark
                          ? colors.yellowSoftInk
                          : colors.yellowInk,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {loading || sessionsLoading || invoiceLoading ? (
            <StateView kind="loading" message="Memuat data operasional dan keuangan..." />
          ) : error || invoiceError ? (
            <StateView
              kind="error"
              title="Sebagian data gagal dimuat"
              message={error ?? invoiceError ?? 'Terjadi gangguan koneksi.'}
              actionLabel="Coba Lagi"
              onAction={() => {
                refresh();
                refreshBilling();
              }}
            />
          ) : null}

          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, { backgroundColor: colors.yellowSoft }]}>
              <Text style={styles.kpiLabel}>Laboratorium</Text>
              <Text style={styles.kpiValue}>{stats.labCount}</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.sage }]}>
              <Text style={styles.kpiLabel}>Praktikan</Text>
              <Text style={styles.kpiValue}>{stats.studentCount}</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.success }]}>
              <Text style={styles.kpiLabel}>Denda Lunas</Text>
              <Text style={styles.kpiValueSmall}>{formatRupiah(stats.paidTotal)}</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.rose }]}>
              <Text style={styles.kpiLabel}>Pending / Unpaid</Text>
              <Text style={styles.kpiValueSmall}>{formatRupiah(stats.pendingTotal)}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Ringkasan Keuangan Denda</Text>
            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Lunas (Paid)</Text>
              <Text style={styles.financeVal}>{formatRupiah(stats.paidTotal)}</Text>
            </View>
            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Menunggu / Belum Bayar</Text>
              <Text style={styles.financeVal}>{formatRupiah(stats.pendingTotal)}</Text>
            </View>
            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Gagal (Failed)</Text>
              <Text style={styles.financeVal}>{formatRupiah(stats.failedTotal)}</Text>
            </View>
            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Dibebaskan / Izin (Waived)</Text>
              <Text style={styles.financeVal}>{formatRupiah(stats.waivedTotal)}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Jadwal Aktif & Mendatang ({stats.activeSessions.length + stats.upcomingSessions.length})
            </Text>
            {stats.activeSessions.length + stats.upcomingSessions.length === 0 ? (
              <Text style={styles.emptyText}>
                Tidak ada jadwal aktif atau mendatang pada rentang waktu ini.
              </Text>
            ) : (
              [...stats.activeSessions, ...stats.upcomingSessions].map((s) => (
                <View key={s.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{s.practicalName}</Text>
                    <Text style={styles.rowSub}>
                      {s.className} · {s.room ?? '-'} · {s.date} ({s.startTime}–{s.endTime} WIB)
                    </Text>
                  </View>
                  <StatusPill
                    label={s.status === 'open' ? 'Aktif' : 'Mendatang'}
                    tone={s.status === 'open' ? 'success' : 'warning'}
                  />
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Riwayat Kegiatan ({stats.closedSessions.length})
            </Text>
            {stats.closedSessions.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada sesi selesai pada rentang waktu ini.
              </Text>
            ) : (
              stats.closedSessions.map((s) => (
                <View key={s.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{s.practicalName}</Text>
                    <Text style={styles.rowSub}>
                      {s.className} · {s.room ?? '-'} · {s.date} ({s.startTime}–{s.endTime} WIB)
                    </Text>
                  </View>
                  <StatusPill label="Selesai" tone="neutral" />
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Riwayat Tagihan Denda ({filteredInvoices.length})
            </Text>
            {filteredInvoices.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada tagihan denda pada rentang waktu ini.
              </Text>
            ) : (
              filteredInvoices.map((inv) => (
                <View key={inv.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {formatRupiah(inv.amount)} · Terlambat {inv.lateMinutes} menit
                    </Text>
                    <Text style={styles.rowSub}>
                      Sesi: {inv.sessionId} · Mahasiswa: {inv.studentId.slice(0, 10)}
                    </Text>
                    <Text style={styles.rowSub}>{formatTimestampWIB(inv.createdAt)}</Text>
                  </View>
                  <StatusPill label={inv.status.toUpperCase()} tone={invoiceTone(inv.status)} />
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  scrollContent: { padding: 20, paddingBottom: 36, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  refreshBtn: {
    width: 38,
    height: 38,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshIcon: { fontSize: 19, lineHeight: 22, fontWeight: '700', color: colors.ink },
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
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: {
    width: '48%',
    borderRadius: radius.xl,
    padding: 16,
    gap: 6,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  kpiValue: { fontSize: 26, fontWeight: '800', color: colors.ink },
  kpiValueSmall: { fontSize: 18, fontWeight: '800', color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: 18,
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  financeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: colors.canvas,
  },
  financeLabel: { fontSize: 13, color: colors.muted },
  financeVal: { fontSize: 13, fontWeight: '700', color: colors.ink },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.canvas,
  },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  emptyText: { fontSize: 13, color: colors.muted },
});
