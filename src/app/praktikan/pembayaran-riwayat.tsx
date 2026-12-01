import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useBilling } from '../../context/BillingContext';
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { PAYMENT_STATUS_META } from '../../components/praktikan/billing/InvoiceCard';
import {
  formatRupiah,
  formatTimestampWIB,
  getGroupedCardRadius,
  radius,
} from '../../theme/tokens';
import type { PaymentStatus } from '../../types/sprint4';

type FilterKey = 'all' | PaymentStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'success', label: 'Berhasil' },
  { key: 'pending', label: 'Menunggu' },
  { key: 'failed', label: 'Gagal' },
];

export default function PraktikanPaymentHistoryScreen() {
  const router = useRouter();
  const { authUser } = useAuth();
  const { sessions } = useAttendance();
  const { colors } = useTheme();
  const {
    myInvoices,
    myTransactions,
    invoiceLoading,
    invoiceError,
    pollStatus,
    refresh,
  } = useBilling();

  const [filter, setFilter] = useState<FilterKey>('all');
  const [pollingId, setPollingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    refresh();
    setTimeout(() => setRefreshing(false), 600);
  };
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const invoiceMap = useMemo(() => {
    const map = new Map<string, (typeof myInvoices)[number]>();
    myInvoices.forEach((inv) => map.set(inv.id, inv));
    return map;
  }, [myInvoices]);

  const sessionMap = useMemo(() => {
    const map = new Map<string, (typeof sessions)[number]>();
    sessions.forEach((s) => map.set(s.id, s));
    return map;
  }, [sessions]);

  const sortedTransactions = useMemo(
    () =>
      [...myTransactions].sort((a, b) =>
        (b.transactionTime ?? b.verifiedAt ?? '').localeCompare(
          a.transactionTime ?? a.verifiedAt ?? ''
        )
      ),
    [myTransactions]
  );

  const filteredTransactions = useMemo(() => {
    if (filter === 'all') return sortedTransactions;
    return sortedTransactions.filter((tx) => tx.status === filter);
  }, [sortedTransactions, filter]);

  const handleQuickPoll = async (transactionId: string) => {
    setPollingId(transactionId);
    setFeedback(null);
    try {
      const res = await pollStatus(transactionId);
      setFeedback({
        message: `Order ${res.orderId}: status server saat ini "${PAYMENT_STATUS_META[res.status].label}".`,
        isError: res.status === 'failed',
      });
    } catch (err) {
      setFeedback({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memeriksa status transaksi.',
        isError: true,
      });
    } finally {
      setPollingId(null);
    }
  };

  if (!authUser || authUser.role !== 'praktikan') {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Akses Khusus Praktikan"
            message="Riwayat pembayaran denda hanya dapat diakses oleh akun Praktikan."
            actionLabel="Kembali"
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
          <View
            style={[
              styles.headerCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.headerTextWrap}>
              <Text style={[styles.headerTitle, { color: colors.ink }]}>
                Riwayat Pembayaran
              </Text>
              <Text style={[styles.headerSub, { color: colors.muted }]}>
                Catatan transaksi Midtrans Sandbox yang tersimpan permanen.
              </Text>
            </View>
          </View>

          {feedback ? (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: feedback.isError
                    ? colors.dangerBg
                    : colors.yellowSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.noticeText,
                  {
                    color: feedback.isError
                      ? colors.dangerInk
                      : colors.yellowSoftInk,
                  },
                ]}
              >
                {feedback.message}
              </Text>
            </View>
          ) : null}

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

          {invoiceLoading ? (
            <StateView
              kind="loading"
              title="Memuat riwayat pembayaran..."
              message="Mengambil data transaksi pembayaran Anda."
            />
          ) : invoiceError ? (
            <StateView
              kind="error"
              title="Gagal Memuat Riwayat"
              message={invoiceError}
              actionLabel="Coba Lagi"
              onAction={refresh}
            />
          ) : filteredTransactions.length === 0 ? (
            <StateView
              kind="empty"
              title="Belum Ada Riwayat Pembayaran"
              message={
                filter === 'all'
                  ? 'Transaksi pembayaran denda Midtrans Sandbox Anda akan tampil di sini.'
                  : 'Tidak ada transaksi dengan status yang dipilih.'
              }
              actionLabel={
                filter === 'all' ? 'Lihat Tagihan Denda' : 'Tampilkan Semua'
              }
              onAction={() =>
                filter === 'all'
                  ? router.push('/praktikan/tagihan')
                  : setFilter('all')
              }
            />
          ) : (
            <View style={styles.list}>
              {filteredTransactions.map((tx, index) => {
                const statusMeta = PAYMENT_STATUS_META[tx.status];
                const invoice = invoiceMap.get(tx.invoiceId);
                const session = invoice
                  ? sessionMap.get(invoice.sessionId)
                  : undefined;
                const isPolling = pollingId === tx.id;

                return (
                  <View
                    key={tx.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                      getGroupedCardRadius(index, filteredTransactions.length),
                    ]}
                  >
                    <View style={styles.topRow}>
                      <Text
                        style={[
                          styles.providerTag,
                          {
                            backgroundColor: colors.lavender,
                            color: colors.lavenderInk,
                          },
                        ]}
                      >
                        Midtrans Sandbox
                      </Text>
                      <StatusPill
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                      />
                    </View>

                    <Text style={[styles.txTitle, { color: colors.ink }]}>
                      {session?.practicalName ?? `Tagihan ${tx.invoiceId}`}
                    </Text>

                    <Text style={[styles.amountText, { color: colors.ink }]}>
                      {formatRupiah(tx.amount)}
                    </Text>

                    <View
                      style={[
                        styles.metaGroup,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.metaText, { color: colors.muted }]}>
                        Order ID: {tx.orderId}
                      </Text>
                      {tx.transactionTime ? (
                        <Text style={[styles.metaText, { color: colors.muted }]}>
                          Waktu Transaksi:{' '}
                          {formatTimestampWIB(tx.transactionTime)}
                        </Text>
                      ) : null}
                      {tx.verifiedAt ? (
                        <Text style={[styles.metaText, { color: colors.muted }]}>
                          Diverifikasi: {formatTimestampWIB(tx.verifiedAt)}
                        </Text>
                      ) : null}
                      {tx.failureReason ? (
                        <Text
                          style={[styles.errorText, { color: colors.dangerInk }]}
                        >
                          Alasan gagal: {tx.failureReason}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.cardActions}>
                      <Pressable
                        onPress={() =>
                          router.push(`/praktikan/pembayaran/${tx.invoiceId}`)
                        }
                        style={[
                          styles.detailBtn,
                          {
                            backgroundColor: colors.cardAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.detailBtnText, { color: colors.ink }]}
                        >
                          Detail Tagihan
                        </Text>
                      </Pressable>

                      {tx.status === 'pending' ? (
                        <Pressable
                          disabled={isPolling}
                          onPress={() => handleQuickPoll(tx.id)}
                          style={[
                            styles.pollBtn,
                            { backgroundColor: colors.yellow },
                            isPolling && styles.btnDisabled,
                          ]}
                        >
                          {isPolling ? (
                            <ActivityIndicator
                              size="small"
                              color={colors.yellowInk}
                            />
                          ) : (
                            <Text
                              style={[
                                styles.pollBtnText,
                                { color: colors.yellowInk },
                              ]}
                            >
                              Cek Status
                            </Text>
                          )}
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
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
  headerCard: { borderRadius: radius.xl, borderWidth: 1, padding: 18 },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  headerTextWrap: { flex: 1, gap: 4 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  headerSub: { fontSize: 12, lineHeight: 17 },
  refreshBtn: {
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '700' },
  noticeBox: { borderRadius: radius.md, padding: 14 },
  noticeText: { fontSize: 13, fontWeight: '600' },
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
  card: { borderRadius: radius.xl, borderWidth: 1, padding: 18, gap: 8 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  providerTag: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  txTitle: { fontSize: 16, fontWeight: '700' },
  amountText: { fontSize: 20, fontWeight: '800' },
  metaGroup: { gap: 3, paddingTop: 6, borderTopWidth: 1 },
  metaText: { fontSize: 12 },
  errorText: { fontSize: 12, fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 6 },
  detailBtn: {
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
  },
  detailBtnText: { fontSize: 12, fontWeight: '700' },
  pollBtn: {
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: 10,
    alignItems: 'center',
  },
  pollBtnText: { fontSize: 12, fontWeight: '700' },
  btnDisabled: { opacity: 0.55 },
});
