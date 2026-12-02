import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { apiRequest } from './apiClient';
import type {
  CreatePaymentResponse,
  PaymentStatus,
  PaymentTransaction,
} from '../../types/sprint4';

function mapPaymentStatus(value: unknown): PaymentStatus {
  if (value === 'success' || value === 'failed') return value;
  return 'pending';
}

function mapTransaction(id: string, data: Record<string, unknown>): PaymentTransaction {
  return {
    id,
    invoiceId: String(data.invoiceId ?? ''),
    studentId: String(data.studentId ?? ''),
    provider: 'midtrans',
    environment: 'sandbox',
    orderId: String(data.orderId ?? ''),
    amount: typeof data.amount === 'number' ? data.amount : Number(data.amount ?? 0),
    status: mapPaymentStatus(data.status),
    transactionTime: data.transactionTime ? String(data.transactionTime) : undefined,
    verifiedAt: data.verifiedAt ? String(data.verifiedAt) : undefined,
    failureReason: data.failureReason ? String(data.failureReason) : undefined,
  };
}

export function subscribeTransactionsForStudent(
  studentId: string,
  onData: (transactions: PaymentTransaction[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, 'paymentTransactions'),
    where('studentId', '==', studentId),
    orderBy('transactionTime', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapTransaction(docSnap.id, docSnap.data())));
    },
    (error) => onError?.(error)
  );
}

export function createPayment(invoiceId: string): Promise<CreatePaymentResponse> {
  return apiRequest<CreatePaymentResponse>('/api/payments/midtrans/create', {
    method: 'POST',
    body: { invoiceId },
  });
}

export function fetchTransaction(
  transactionId: string
): Promise<PaymentTransaction> {
  return apiRequest<PaymentTransaction>(
    `/api/payments/${encodeURIComponent(transactionId)}`
  );
}

export type PollOptions = {
  intervalMs?: number;
  maxAttempts?: number;
  onUpdate?: (transaction: PaymentTransaction) => void;
};

// Polls the backend for the verified status. The client can never promote a
// transaction to `success` on its own; it only reads backend-verified state.
export async function pollPaymentStatus(
  transactionId: string,
  options: PollOptions = {}
): Promise<PaymentTransaction> {
  const intervalMs = options.intervalMs ?? 3000;
  const maxAttempts = options.maxAttempts ?? 20;

  let last: PaymentTransaction | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    last = await fetchTransaction(transactionId);
    options.onUpdate?.(last);
    if (last.status !== 'pending') return last;
    if (attempt < maxAttempts - 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  if (!last) {
    throw new Error('Transaksi tidak ditemukan.');
  }
  return last;
}
