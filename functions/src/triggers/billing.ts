import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { COLLECTIONS, asNumber, asString } from '../lib/firestore';
import { sendPushToUsers } from '../lib/notifications';

function formatIdr(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

// Sends the payment lifecycle notification after the webhook has updated the
// transaction. Kept in a trigger so webhook retries stay idempotent.
export const onPaymentUpdated = onDocumentUpdated(
  'paymentTransactions/{transactionId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!after) return;
    const status = asString(after.status);
    if (before && asString(before.status) === status) return;

    const studentId = asString(after.studentId);
    if (!studentId) return;

    const amount = asNumber(after.amount);
    const invoiceId = asString(after.invoiceId);
    const transactionId = asString(after.orderId) || event.params.transactionId;

    if (status === 'success') {
      await sendPushToUsers(
        [studentId],
        'Pembayaran Berhasil',
        `Pembayaran denda ${formatIdr(amount)} telah diverifikasi.`,
        { type: 'payment_success', invoiceId, transactionId, studentId, amount }
      );
      return;
    }
    if (status === 'failed') {
      await sendPushToUsers(
        [studentId],
        'Pembayaran Gagal',
        `Pembayaran denda ${formatIdr(amount)} gagal. Silakan coba lagi.`,
        { type: 'payment_failed', invoiceId, transactionId, studentId, amount }
      );
      return;
    }
    await sendPushToUsers(
      [studentId],
      'Pembayaran Menunggu',
      `Pembayaran denda ${formatIdr(amount)} masih diproses.`,
      { type: 'payment_follow_up', invoiceId, transactionId, studentId, amount }
    );
  }
);
