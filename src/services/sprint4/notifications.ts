import type { NotificationPayload } from '../../types/notification';
import type { FineInvoice, PaymentTransaction } from '../../types/sprint4';

export type BillingNotification = {
  title: string;
  body: string;
  payload: NotificationPayload;
};

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function buildInvoiceNotification(invoice: FineInvoice): BillingNotification {
  return {
    title: 'Denda Keterlambatan Baru',
    body: `Anda memiliki denda ${formatIdr(invoice.amount)} untuk sesi praktikum.`,
    payload: {
      type: 'invoice_created',
      sessionId: invoice.sessionId,
      invoiceId: invoice.id,
      studentId: invoice.studentId,
      amount: invoice.amount,
    },
  };
}

export function buildPaymentNotification(
  transaction: PaymentTransaction
): BillingNotification {
  if (transaction.status === 'success') {
    return {
      title: 'Pembayaran Berhasil',
      body: `Pembayaran denda ${formatIdr(transaction.amount)} telah diverifikasi.`,
      payload: {
        type: 'payment_success',
        invoiceId: transaction.invoiceId,
        transactionId: transaction.id,
        studentId: transaction.studentId,
        amount: transaction.amount,
      },
    };
  }
  if (transaction.status === 'failed') {
    return {
      title: 'Pembayaran Gagal',
      body: `Pembayaran denda ${formatIdr(transaction.amount)} gagal. Silakan coba lagi.`,
      payload: {
        type: 'payment_failed',
        invoiceId: transaction.invoiceId,
        transactionId: transaction.id,
        studentId: transaction.studentId,
        amount: transaction.amount,
      },
    };
  }
  return {
    title: 'Pembayaran Menunggu',
    body: `Pembayaran denda ${formatIdr(transaction.amount)} masih diproses.`,
    payload: {
      type: 'payment_follow_up',
      invoiceId: transaction.invoiceId,
      transactionId: transaction.id,
      studentId: transaction.studentId,
      amount: transaction.amount,
    },
  };
}
