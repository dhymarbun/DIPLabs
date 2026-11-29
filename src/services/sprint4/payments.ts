import { apiRequest } from './apiClient';
import type { CreatePaymentResponse, PaymentTransaction } from '../../types/sprint4';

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
