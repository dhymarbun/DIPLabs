import { Snap } from 'midtrans-client';

export type MidtransConfig = {
  isProduction: boolean;
  serverKey: string;
  clientKey: string;
};

export type MidtransNotification = {
  order_id: string;
  transaction_status: string;
  gross_amount: string;
  signature_key: string;
  fraud_status?: string;
  transaction_time?: string;
  currency?: string;
};

export function createSnapClient(): Snap {
  const config: MidtransConfig = {
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    serverKey: process.env.MIDTRANS_SERVER_KEY || '',
    clientKey: process.env.MIDTRANS_CLIENT_KEY || '',
  };
  return new Snap(config);
}

export function computeSignature(payload: MidtransNotification): string {
  const serverKey = process.env.MIDTRANS_SERVER_KEY || '';
  const raw = `${payload.order_id}|${payload.transaction_status}|${payload.gross_amount}|${serverKey}`;
  return require('crypto').createHash('sha512').update(raw).digest('hex');
}

export function verifySignature(payload: MidtransNotification): boolean {
  const expected = computeSignature(payload);
  const provided = payload.signature_key;
  if (!provided || !expected) return false;
  return provided.toLowerCase() === expected.toLowerCase();
}

export function mapStatus(transactionStatus: string, fraudStatus?: string): 'success' | 'failed' | 'pending' {
  if (transactionStatus === 'settlement' || transactionStatus === 'capture') return 'success';
  if (transactionStatus === 'pending') return 'pending';
  if (transactionStatus === 'deny' || transactionStatus === 'cancel' || transactionStatus === 'expire' || transactionStatus === 'refund') return 'failed';
  return 'pending';
}
