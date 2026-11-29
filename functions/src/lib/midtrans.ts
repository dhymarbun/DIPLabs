import crypto from 'node:crypto';
import midtransClient from 'midtrans-client';
import { defineSecret } from 'firebase-functions/params';

export const MIDTRANS_SERVER_KEY = defineSecret('MIDTRANS_SERVER_KEY');
export const MIDTRANS_CLIENT_KEY = defineSecret('MIDTRANS_CLIENT_KEY');

function readServerKey(): string {
  const fromParam = MIDTRANS_SERVER_KEY.value();
  const key = fromParam || process.env.MIDTRANS_SERVER_KEY || '';
  if (!key) {
    throw new Error('MIDTRANS_SERVER_KEY belum diatur pada environment Functions.');
  }
  return key;
}

export function isProduction(): boolean {
  return process.env.MIDTRANS_IS_PRODUCTION === 'true';
}

export function createSnapClient(): InstanceType<typeof midtransClient.Snap> {
  return new midtransClient.Snap({
    isProduction: isProduction(),
    serverKey: readServerKey(),
    clientKey: MIDTRANS_CLIENT_KEY.value() || process.env.MIDTRANS_CLIENT_KEY || '',
  });
}

export function computeSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string
): string {
  return crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');
}

export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  transaction_id?: string;
  payment_type?: string;
  transaction_time?: string;
};

export function verifySignature(payload: MidtransNotification): boolean {
  const expected = computeSignature(
    payload.order_id,
    payload.status_code,
    payload.gross_amount,
    readServerKey()
  );
  return expected === payload.signature_key;
}

export type MappedPaymentStatus = 'success' | 'pending' | 'failed';

export function mapStatus(
  transactionStatus: string,
  fraudStatus?: string
): MappedPaymentStatus {
  if (transactionStatus === 'capture') {
    return fraudStatus === 'challenge' ? 'pending' : 'success';
  }
  if (transactionStatus === 'settlement') return 'success';
  if (transactionStatus === 'pending') return 'pending';
  if (
    transactionStatus === 'deny' ||
    transactionStatus === 'cancel' ||
    transactionStatus === 'expire' ||
    transactionStatus === 'failure'
  ) {
    return 'failed';
  }
  return 'pending';
}
