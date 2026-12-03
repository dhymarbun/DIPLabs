import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { useAttendance } from '../../../context/AttendanceContext';
import { useBilling } from '../../../context/BillingContext';
import { useTheme } from '../../../context/ThemeContext';
import { StateView } from '../../../components/shared/StateView';
import { StatusPill } from '../../../components/shared/StatusPill';
import {
  INVOICE_STATUS_META,
  PAYMENT_STATUS_META,
} from '../../../components/praktikan/billing/InvoiceCard';
import { formatRupiah, formatTimestampWIB, radius } from '../../../theme/tokens';
import type {
  CreatePaymentResponse,
  PaymentTransaction,
} from '../../../types/sprint4';

export default function PraktikanPaymentDetailScreen() {
  const router = useRouter();
  const { invoiceId } = useLocalSearchParams<{ invoiceId: string }>();
  const { authUser } = useAuth();
  const { sessions } = useAttendance();
  const { colors } = useTheme();
  const {
    myInvoices,
    myTransactions,
    invoiceLoading,
    invoiceError,
    startPayment,
    pollStatus,
    refresh,
  } = useBilling();

  const [startingPayment, setStartingPayment] = useState(false);
  const [pollingStatus, setPollingStatus] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSession, setActiveSession] =
    useState<CreatePaymentResponse | null>(null);
  const [polledTx, setPolledTx] = useState<PaymentTransaction | null>(null);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const pollInFlightRef = useRef(false);

  const invoice = useMemo(
    () => myInvoices.find((inv) => inv.id === invoiceId),
    [myInvoices, invoiceId]
  );

  const session = useMemo(
    () =>
      invoice ? sessions.find((s) => s.id === invoice.sessionId) : undefined,
    [sessions, invoice]
  );

  const invoiceTransactions = useMemo(() => {
    if (!invoiceId) return [];
    return myTransactions
      .filter((tx) => tx.invoiceId === invoiceId)
      .sort((a, b) =>
        (b.transactionTime ?? b.verifiedAt ?? '').localeCompare(
          a.transactionTime ?? a.verifiedAt ?? ''
        )
      );
  }, [myTransactions, invoiceId]);

  const latestTransactionId =
    activeSession?.transactionId ??
    invoice?.latestTransactionId ??
    invoiceTransactions[0]?.id ??
    null;

  const isPendingPayment =
    invoice?.status === 'pending' && Boolean(latestTransactionId);

  const verifyStatus = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!latestTransactionId || pollInFlightRef.current) return;
      const silent = options?.silent ?? false;
      pollInFlightRef.current = true;
      if (!silent) {
        setPollingStatus(true);
        setFeedback(null);
      }
      try {
        const tx = await pollStatus(latestTransactionId);
        setPolledTx(tx);
        if (tx.status === 'success') {
          setFeedback({
            message:
              'Pembayaran telah diverifikasi berhasil oleh server Midtrans Sandbox.',
            isError: false,
          });
        } else if (tx.status === 'failed') {
          setFeedback({
            message:
              tx.failureReason ||
              'Pembayaran gagal atau kedaluwarsa. Anda dapat memulai transaksi baru.',
            isError: true,
          });
        } else if (!silent) {
          setFeedback({
            message:
              'Status pembayaran masih menunggu penyelesaian di Midtrans Sandbox.',
            isError: false,
          });
        }
      } catch (err) {
        if (!silent) {
          setFeedback({
            message:
              err instanceof Error
                ? err.message
                : 'Gagal memeriksa status pembayaran ke server.',
            isError: true,
          });
        }
      } finally {
        pollInFlightRef.current = false;
        if (!silent) {
          setPollingStatus(false);
        }
      }
    },
    [latestTransactionId, pollStatus]
  );

  // Automatic verification while payment is pending: on mount/change, every 4s, and when returning from Midtrans browser.
  useEffect(() => {
    if (!isPendingPayment) return;

    void verifyStatus({ silent: true });

    const intervalId = setInterval(() => {
      void verifyStatus({ silent: true });
    }, 4000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void verifyStatus({ silent: true });
      }
    });

    return () => {
      clearInterval(intervalId);
      appStateSub.remove();
    };
  }, [isPendingPayment, verifyStatus]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      refresh();
      if (
        latestTransactionId &&
        invoice &&
        invoice.status !== 'paid' &&
        invoice.status !== 'waived'
      ) {
        await verifyStatus({ silent: false });
      }
    } finally {
      setRefreshing(false);
    }
  }, [invoice, latestTransactionId, refresh, verifyStatus]);

  if (!authUser || authUser.role !== 'praktikan') {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Akses Khusus Praktikan"
            message="Halaman pembayaran denda hanya dapat diakses oleh akun Praktikan."
            actionLabel="Kembali"
            onAction={() => router.replace('/')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (invoiceLoading && !invoice) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="loading"
            title="Memuat detail tagihan..."
            message="Menyiapkan data tagihan dan transaksi pembayaran."
          />
        </View>
      </SafeAreaView>
    );
  }

  if (invoiceError && !invoice) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="error"
            title="Gagal Memuat Tagihan"
            message={invoiceError}
            actionLabel="Coba Lagi"
            onAction={refresh}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!invoice) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="empty"
            title="Tagihan Tidak Ditemukan"
            message="Tagihan yang Anda cari tidak tersedia atau bukan milik akun Anda."
            actionLabel="Kembali ke Tagihan"
            onAction={() => router.replace('/praktikan/tagihan')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const statusMeta = INVOICE_STATUS_META[invoice.status];
  const canStartPayment =
    invoice.status === 'unpaid' ||
    invoice.status === 'failed' ||
    invoice.status === 'pending';

  const handleOpenRedirectUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        setFeedback({
          message: `Tautan pembayaran tidak dapat dibuka otomatis: ${url}`,
          isError: true,
        });
        return;
      }
      await Linking.openURL(url);
    } catch (err) {
      setFeedback({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal membuka halaman pembayaran Midtrans Sandbox.',
        isError: true,
      });
    }
  };

  const handleStartPayment = async () => {
    setStartingPayment(true);
    setFeedback(null);
    try {
      const res = await startPayment(invoice.id);
      setActiveSession(res);
      setFeedback({
        message: `Transaksi Midtrans Sandbox dibuat (${res.orderId}). Selesaikan pembayaran di halaman Midtrans lalu tekan "Cek Status Pembayaran".`,
        isError: false,
      });
      if (res.redirectUrl) {
        await handleOpenRedirectUrl(res.redirectUrl);
      }
    } catch (err) {
      setFeedback({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memulai transaksi Midtrans Sandbox. Periksa koneksi atau coba lagi.',
        isError: true,
      });
    } finally {
      setStartingPayment(false);
    }
  };

  const handlePollStatus = async () => {
    await verifyStatus({ silent: false });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.yellow}
            colors={[colors.yellow]}
            progressBackgroundColor={colors.card}
          />
        }
      >
        <View style={styles.container}>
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
                {session?.className ?? 'Tagihan Denda'}
              </Text>
              <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
            </View>

            <Text style={[styles.title, { color: colors.ink }]}>
              {session?.practicalName ?? `Sesi ${invoice.sessionId}`}
            </Text>

            <View
              style={[styles.amountBox, { backgroundColor: colors.cardAlt }]}
            >
              <Text style={[styles.amountLabel, { color: colors.muted }]}>
                Total Denda (IDR)
              </Text>
              <Text style={[styles.amountValue, { color: colors.ink }]}>
                {formatRupiah(invoice.amount)}
              </Text>
            </View>

            <View style={[styles.infoList, { borderTopColor: colors.border }]}>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  ID Tagihan
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  {invoice.id}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  Alasan
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  Terlambat {invoice.lateMinutes} menit
                </Text>
              </View>
              {session?.date ? (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: colors.muted }]}>
                    Jadwal Sesi
                  </Text>
                  <Text style={[styles.infoValue, { color: colors.ink }]}>
                    {session.date} • {session.startTime}–{session.endTime} WIB
                  </Text>
                </View>
              ) : null}
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: colors.muted }]}>
                  Dibuat
                </Text>
                <Text style={[styles.infoValue, { color: colors.ink }]}>
                  {formatTimestampWIB(invoice.createdAt)}
                </Text>
              </View>
              {invoice.dueAt ? (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: colors.muted }]}>
                    Batas Bayar
                  </Text>
                  <Text style={[styles.infoValue, { color: colors.ink }]}>
                    {formatTimestampWIB(invoice.dueAt)}
                  </Text>
                </View>
              ) : null}
              {invoice.paidAt ? (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: colors.muted }]}>
                    Lunas Pada
                  </Text>
                  <Text style={[styles.infoValue, { color: colors.ink }]}>
                    {formatTimestampWIB(invoice.paidAt)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <View
            style={[styles.policyBox, { backgroundColor: colors.lavender }]}
          >
            <Text style={[styles.policyTitle, { color: colors.lavenderInk }]}>
              Catatan Pembayaran Sandbox
            </Text>
            <Text style={[styles.policyText, { color: colors.lavenderInk }]}>
              Status akhir pembayaran hanya diverifikasi oleh backend melalui
              webhook Midtrans Sandbox. Membayar denda tidak mengubah status
              kehadiran praktikum Anda.
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              Pembayaran Midtrans Sandbox
            </Text>

            {invoice.status === 'paid' ? (
              <Text style={[styles.paidNote, { color: colors.successInk }]}>
                Tagihan ini sudah lunas dan terverifikasi oleh server.
              </Text>
            ) : invoice.status === 'waived' ? (
              <Text style={[styles.paidNote, { color: colors.lavenderInk }]}>
                Tagihan ini telah dibebaskan (waived) sehingga tidak perlu
                dibayar.
              </Text>
            ) : (
              <View style={styles.actionGroup}>
                <Pressable
                  disabled={!canStartPayment || startingPayment}
                  onPress={handleStartPayment}
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.yellow },
                    (!canStartPayment || startingPayment) && styles.btnDisabled,
                  ]}
                >
                  {startingPayment ? (
                    <ActivityIndicator size="small" color={colors.yellowInk} />
                  ) : (
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { color: colors.yellowInk },
                      ]}
                    >
                      {invoice.status === 'failed'
                        ? 'Coba Bayar Ulang via Midtrans Sandbox'
                        : invoice.status === 'pending'
                          ? 'Lanjutkan / Bayar Ulang via Midtrans'
                          : 'Bayar via Midtrans Sandbox'}
                    </Text>
                  )}
                </Pressable>

                {activeSession?.redirectUrl ? (
                  <Pressable
                    onPress={() =>
                      handleOpenRedirectUrl(activeSession.redirectUrl as string)
                    }
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.cardAlt,
                        borderColor: colors.yellow,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.secondaryBtnText, { color: colors.yellow }]}
                    >
                      Buka Halaman Midtrans Sandbox
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            {latestTransactionId &&
            invoice.status !== 'paid' &&
            invoice.status !== 'waived' ? (
              <Pressable
                disabled={pollingStatus}
                onPress={handlePollStatus}
                style={[
                  styles.outlineBtn,
                  {
                    backgroundColor: colors.cardAlt,
                    borderColor: colors.border,
                  },
                  pollingStatus && styles.btnDisabled,
                ]}
              >
                {pollingStatus ? (
                  <ActivityIndicator size="small" color={colors.ink} />
                ) : (
                  <Text style={[styles.outlineBtnText, { color: colors.ink }]}>
                    Cek Status Pembayaran (Verifikasi Server)
                  </Text>
                )}
              </Pressable>
            ) : null}

            {isPendingPayment ? (
              <Text style={[styles.autoPollHint, { color: colors.muted }]}>
                Status diperiksa otomatis setiap beberapa detik. Anda juga bisa
                tarik layar ke bawah atau tekan tombol di atas untuk cek langsung.
              </Text>
            ) : null}

            {polledTx ? (
              <View
                style={[styles.polledBox, { backgroundColor: colors.cardAlt }]}
              >
                <View style={styles.headerRow}>
                  <Text style={[styles.polledTitle, { color: colors.ink }]}>
                    Hasil Verifikasi Server
                  </Text>
                  <StatusPill
                    label={PAYMENT_STATUS_META[polledTx.status].label}
                    tone={PAYMENT_STATUS_META[polledTx.status].tone}
                  />
                </View>
                <Text style={[styles.polledMeta, { color: colors.muted }]}>
                  Order: {polledTx.orderId}
                </Text>
                {polledTx.verifiedAt ? (
                  <Text style={[styles.polledMeta, { color: colors.muted }]}>
                    Diverifikasi: {formatTimestampWIB(polledTx.verifiedAt)}
                  </Text>
                ) : null}
                {polledTx.failureReason ? (
                  <Text style={[styles.polledError, { color: colors.dangerInk }]}>
                    Alasan: {polledTx.failureReason}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                Riwayat Transaksi ({invoiceTransactions.length})
              </Text>
              <Pressable
                onPress={() => router.push('/praktikan/pembayaran-riwayat')}
              >
                <Text style={[styles.linkText, { color: colors.yellow }]}>
                  Semua Riwayat →
                </Text>
              </Pressable>
            </View>

            {invoiceTransactions.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                Belum ada percobaan pembayaran untuk tagihan ini.
              </Text>
            ) : (
              <View style={styles.txList}>
                {invoiceTransactions.map((tx) => {
                  const txMeta = PAYMENT_STATUS_META[tx.status];
                  return (
                    <View
                      key={tx.id}
                      style={[
                        styles.txItem,
                        { borderBottomColor: colors.border },
                      ]}
                    >
                      <View style={styles.txMain}>
                        <Text style={[styles.txOrder, { color: colors.ink }]}>
                          {tx.orderId}
                        </Text>
                        <Text style={[styles.txSub, { color: colors.muted }]}>
                          Midtrans Sandbox • {formatRupiah(tx.amount)}
                        </Text>
                        {tx.transactionTime ? (
                          <Text style={[styles.txSub, { color: colors.muted }]}>
                            {formatTimestampWIB(tx.transactionTime)}
                          </Text>
                        ) : null}
                        {tx.failureReason ? (
                          <Text
                            style={[
                              styles.polledError,
                              { color: colors.dangerInk },
                            ]}
                          >
                            {tx.failureReason}
                          </Text>
                        ) : null}
                      </View>
                      <StatusPill label={txMeta.label} tone={txMeta.tone} />
                    </View>
                  );
                })}
              </View>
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    alignItems: 'center',
  },
  container: { width: '100%', maxWidth: 640, gap: 14 },
  noticeBox: { borderRadius: radius.md, padding: 14 },
  noticeText: { fontSize: 13, fontWeight: '600', lineHeight: 19 },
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
  amountBox: { borderRadius: radius.md, padding: 14, gap: 4 },
  amountLabel: { fontSize: 12 },
  amountValue: { fontSize: 26, fontWeight: '800' },
  infoList: { borderTopWidth: 1, paddingTop: 10, gap: 8 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  policyBox: { borderRadius: radius.md, padding: 16, gap: 4 },
  policyTitle: { fontSize: 13, fontWeight: '700' },
  policyText: { fontSize: 12, lineHeight: 18, opacity: 0.92 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  paidNote: { fontSize: 13, fontWeight: '600' },
  actionGroup: { gap: 10 },
  primaryBtn: {
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700' },
  outlineBtn: {
    borderRadius: radius.pill,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1,
  },
  outlineBtnText: { fontSize: 13, fontWeight: '700' },
  autoPollHint: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
  btnDisabled: { opacity: 0.5 },
  polledBox: { borderRadius: radius.md, padding: 14, gap: 6 },
  polledTitle: { fontSize: 13, fontWeight: '700' },
  polledMeta: { fontSize: 12 },
  polledError: { fontSize: 12, fontWeight: '600' },
  linkText: { fontSize: 12, fontWeight: '700' },
  emptyText: { fontSize: 13 },
  txList: { gap: 10 },
  txItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  txMain: { flex: 1, gap: 2 },
  txOrder: { fontSize: 13, fontWeight: '700' },
  txSub: { fontSize: 12 },
});
