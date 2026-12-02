import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PillTone, StatusPill } from '../../shared/StatusPill';
import { useTheme } from '../../../context/ThemeContext';
import {
  formatRupiah,
  formatTimestampWIB,
  getGroupedCardRadius,
  pressedFeedback,
  radius,
} from '../../../theme/tokens';
import type {
  FineInvoice,
  FineInvoiceStatus,
  PaymentStatus,
} from '../../../types/sprint4';
import type { PracticumSession } from '../../../types/attendance';

export const INVOICE_STATUS_META: Record<
  FineInvoiceStatus,
  { label: string; tone: PillTone }
> = {
  unpaid: { label: 'Belum Dibayar', tone: 'danger' },
  pending: { label: 'Menunggu Verifikasi', tone: 'warning' },
  paid: { label: 'Lunas', tone: 'success' },
  failed: { label: 'Gagal', tone: 'danger' },
  waived: { label: 'Dibebaskan', tone: 'lavender' },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: PillTone }
> = {
  pending: { label: 'Menunggu', tone: 'warning' },
  success: { label: 'Berhasil', tone: 'success' },
  failed: { label: 'Gagal', tone: 'danger' },
};

type InvoiceCardProps = {
  invoice: FineInvoice;
  session?: PracticumSession;
  onPress: () => void;
  groupPosition?: { index: number; total: number };
};

export function InvoiceCard({
  invoice,
  session,
  onPress,
  groupPosition,
}: InvoiceCardProps) {
  const { colors } = useTheme();
  const statusMeta = INVOICE_STATUS_META[invoice.status];
  const ctaLabel =
    invoice.status === 'unpaid' || invoice.status === 'failed'
      ? 'Bayar Sekarang →'
      : invoice.status === 'pending'
        ? 'Cek Status →'
        : 'Lihat Detail →';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: pressed ? colors.yellow : colors.border,
        },
        groupPosition && getGroupedCardRadius(groupPosition.index, groupPosition.total),
        pressed && pressedFeedback,
      ]}
    >
      <View style={styles.topRow}>
        <Text
          style={[
            styles.sessionTag,
            { backgroundColor: colors.sage, color: colors.sageInk },
          ]}
          numberOfLines={1}
        >
          {session?.className ?? 'Denda Keterlambatan'}
        </Text>
        <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
      </View>

      <Text style={[styles.title, { color: colors.ink }]} numberOfLines={2}>
        {session?.practicalName ?? `Sesi ${invoice.sessionId}`}
      </Text>

      <Text style={[styles.metaText, { color: colors.muted }]}>
        Terlambat {invoice.lateMinutes} menit
        {session?.date ? ` • ${session.date}` : ''}
      </Text>

      <View style={[styles.bottomRow, { borderTopColor: colors.border }]}>
        <View>
          <Text style={[styles.amountLabel, { color: colors.muted }]}>
            Nominal Denda
          </Text>
          <Text style={[styles.amountValue, { color: colors.ink }]}>
            {formatRupiah(invoice.amount)}
          </Text>
        </View>
        <View style={[styles.ctaPill, { backgroundColor: colors.yellow }]}>
          <Text style={[styles.ctaText, { color: colors.yellowInk }]}>
            {ctaLabel}
          </Text>
        </View>
      </View>

      <Text style={[styles.timestampText, { color: colors.muted }]}>
        {invoice.paidAt
          ? `Dibayar: ${formatTimestampWIB(invoice.paidAt)}`
          : `Dibuat: ${formatTimestampWIB(invoice.createdAt)}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 18,
    gap: 8,
  },
  cardPressed: {
    opacity: 0.9,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sessionTag: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    maxWidth: '58%',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 13,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  amountLabel: {
    fontSize: 11,
  },
  amountValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  ctaPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  timestampText: {
    fontSize: 11,
    marginTop: 2,
  },
});
