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
  if (transactionStatus === 'settlement') return 'success';
  if (transactionStatus === 'capture') {
    if (fraudStatus === 'challenge') return 'pending';
    if (fraudStatus === 'deny') return 'failed';
    return 'success';
  }
  if (transactionStatus === 'pending') return 'pending';
  if (transactionStatus === 'deny' || transactionStatus === 'cancel' || transactionStatus === 'expire' || transactionStatus === 'refund') return 'failed';
  return 'pending';
}

export type MidtransStatusResponse = {
  status_code?: string;
  order_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  transaction_time?: string;
  gross_amount?: string;
};

export async function fetchMidtransTransactionStatus(
  orderId: string
): Promise<MidtransStatusResponse | null> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY || '';
  if (!serverKey) return null;

  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';
  const baseUrl = isProduction
    ? 'https://api.midtrans.com'
    : 'https://api.sandbox.midtrans.com';
  const authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`;

  try {
    const response = await fetch(
      `${baseUrl}/v2/${encodeURIComponent(orderId)}/status`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: authHeader,
        },
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!response.ok) {
      return null;
    }

    const body = (await response.json()) as MidtransStatusResponse;
    if (!body?.transaction_status) {
      return null;
    }
    return body;
  } catch (error) {
    console.warn('[midtrans] status check failed:', error);
    return null;
  }
}
