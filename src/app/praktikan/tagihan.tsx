import React, { useMemo, useState } from 'react';
import {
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
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { InvoiceCard } from '../../components/praktikan/billing/InvoiceCard';
import { formatRupiah, radius } from '../../theme/tokens';
import type { FineInvoiceStatus } from '../../types/sprint4';

type FilterKey = 'all' | FineInvoiceStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Belum Dibayar' },
  { key: 'pending', label: 'Menunggu' },
  { key: 'paid', label: 'Lunas' },
  { key: 'failed', label: 'Gagal' },
  { key: 'waived', label: 'Dibebaskan' },
];

export default function PraktikanTagihanScreen() {
  const router = useRouter();
  const { authUser } = useAuth();
  const { sessions } = useAttendance();
  const { myInvoices, invoiceLoading, invoiceError, refresh } = useBilling();
  const [refreshing, setRefreshing] = useState(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    refresh();
    setTimeout(() => setRefreshing(false), 600);
  };
  const { colors } = useTheme();

  const [filter, setFilter] = useState<FilterKey>('all');

  const sessionMap = useMemo(() => {
    const map = new Map<string, (typeof sessions)[number]>();
    sessions.forEach((s) => map.set(s.id, s));
    return map;
  }, [sessions]);

  const sortedInvoices = useMemo(
    () => [...myInvoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [myInvoices]
  );

  const filteredInvoices = useMemo(() => {
    if (filter === 'all') return sortedInvoices;
    return sortedInvoices.filter((inv) => inv.status === filter);
  }, [sortedInvoices, filter]);

  const summary = useMemo(() => {
    let outstandingAmount = 0;
    let outstandingCount = 0;
    let paidAmount = 0;
    for (const inv of myInvoices) {
      if (
        inv.status === 'unpaid' ||
        inv.status === 'pending' ||
        inv.status === 'failed'
      ) {
        outstandingAmount += inv.amount;
        outstandingCount += 1;
      } else if (inv.status === 'paid') {
        paidAmount += inv.amount;
      }
    }
    return { outstandingAmount, outstandingCount, paidAmount };
  }, [myInvoices]);

  if (!authUser || authUser.role !== 'praktikan') {
    return (
      <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Akses Khusus Praktikan"
            message="Halaman tagihan denda keterlambatan hanya dapat diakses oleh akun Praktikan."
            actionLabel="Kembali"
            onAction={() => router.replace('/')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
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
          <Text style={[styles.pageTitle, { color: colors.ink }]}>
            Tagihan Denda
          </Text>

          {/* Summary Banner */}
          <View style={[styles.summaryCard, { backgroundColor: colors.yellow }]}>
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryLeft}>
                <Text style={[styles.summaryLabel, { color: colors.yellowInk }]}>
                  Total Tagihan Aktif
                </Text>
                <Text style={[styles.summaryAmount, { color: colors.yellowInk }]}>
                  {formatRupiah(summary.outstandingAmount)}
                </Text>
                <Text style={[styles.summarySub, { color: colors.yellowInk }]}>
                  {summary.outstandingCount} tagihan perlu diselesaikan • Lunas:{' '}
                  {formatRupiah(summary.paidAmount)}
                </Text>
              </View>
            </View>

            <View style={styles.summaryActions}>
              <Pressable
                onPress={() => router.push('/praktikan/pembayaran-riwayat')}
                style={[styles.historyBtn, { backgroundColor: colors.yellowInk }]}
              >
                <Text style={styles.historyBtnText}>Riwayat Pembayaran →</Text>
              </Pressable>
            </View>
          </View>

          {/* Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {FILTERS.map((item) => {
              const active = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.yellowSoft : colors.card,
                      borderColor: active ? colors.yellow : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? colors.yellowSoftInk : colors.muted },
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Content */}
          {invoiceLoading ? (
            <StateView
              kind="loading"
              title="Memuat tagihan denda..."
              message="Mengambil data tagihan keterlambatan secara real-time."
            />
          ) : invoiceError ? (
            <StateView
              kind="error"
              title="Gagal Memuat Tagihan"
              message={invoiceError}
              actionLabel="Coba Lagi"
              onAction={refresh}
            />
          ) : filteredInvoices.length === 0 ? (
            <StateView
              kind="empty"
              title={
                filter === 'all'
                  ? 'Tidak Ada Tagihan Denda'
                  : 'Tidak Ada Tagihan di Filter Ini'
              }
              message={
                filter === 'all'
                  ? 'Anda tidak memiliki tagihan denda keterlambatan saat ini.'
                  : 'Coba pilih filter status lain untuk melihat tagihan lainnya.'
              }
              actionLabel={filter !== 'all' ? 'Tampilkan Semua' : undefined}
              onAction={filter !== 'all' ? () => setFilter('all') : undefined}
            />
          ) : (
            <View style={styles.list}>
              {filteredInvoices.map((invoice, index) => (
                <InvoiceCard
                  key={invoice.id}
                  invoice={invoice}
                  groupPosition={{ index, total: filteredInvoices.length }}
                  session={sessionMap.get(invoice.sessionId)}
                  onPress={() =>
                    router.push(`/praktikan/pembayaran/${invoice.id}`)
                  }
                />
              ))}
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    alignItems: 'center',
  },
  container: { width: '100%', maxWidth: 640, gap: 14 },
  pageTitle: { fontSize: 24, fontWeight: '700' },
  pageSubtitle: { fontSize: 13, marginTop: 3 },
  summaryCard: { borderRadius: radius.xl, padding: 20, gap: 14 },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  summaryLeft: { flex: 1, gap: 4 },
  summaryLabel: { fontSize: 12, fontWeight: '700', opacity: 0.78 },
  summaryAmount: { fontSize: 28, fontWeight: '800' },
  summarySub: { fontSize: 12, opacity: 0.85 },
  summaryActions: { flexDirection: 'row', gap: 8 },
  historyBtn: {
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  historyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  refreshBtn: {
    borderRadius: radius.pill,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  refreshBtnText: { fontSize: 13, fontWeight: '700' },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: '500' },
  filterChipTextActive: { fontWeight: '700' },
  list: { gap: 1 },
});
