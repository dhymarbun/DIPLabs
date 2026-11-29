import express, { type Request, type Response } from 'express';
import { HttpsError, onRequest } from 'firebase-functions/v2/https';
import { COLLECTIONS, asNumber, asString, db, stripUndefined } from './lib/firestore';
import { requireAuth } from './lib/auth';
import {
  MIDTRANS_CLIENT_KEY,
  MIDTRANS_SERVER_KEY,
  createSnapClient,
  mapStatus,
  verifySignature,
  type MidtransNotification,
} from './lib/midtrans';

const app = express();
app.use(express.json());

function statusFromHttpsError(error: HttpsError): number {
  switch (error.code) {
    case 'unauthenticated':
      return 401;
    case 'permission-denied':
      return 403;
    case 'not-found':
      return 404;
    case 'invalid-argument':
      return 400;
    default:
      return 400;
  }
}

function handleError(error: unknown, res: Response): void {
  if (error instanceof HttpsError) {
    res.status(statusFromHttpsError(error)).json({ error: error.message });
    return;
  }
  console.error('[api] unhandled error', error);
  res.status(500).json({
    error: error instanceof Error ? error.message : 'Terjadi kesalahan pada server.',
  });
}

function mapTransaction(id: string, data: Record<string, unknown>): Record<string, unknown> {
  return {
    id,
    invoiceId: asString(data.invoiceId),
    studentId: asString(data.studentId),
    provider: 'midtrans',
    environment: 'sandbox',
    orderId: asString(data.orderId),
    amount: asNumber(data.amount),
    status: asString(data.status, 'pending'),
    transactionTime: data.transactionTime ? asString(data.transactionTime) : undefined,
    verifiedAt: data.verifiedAt ? asString(data.verifiedAt) : undefined,
    failureReason: data.failureReason ? asString(data.failureReason) : undefined,
  };
}

async function createPaymentHandler(req: Request, res: Response): Promise<void> {
  try {
    const auth = await requireAuth(req);
    const body = (req.body ?? {}) as { invoiceId?: unknown };
    const invoiceId = typeof body.invoiceId === 'string' ? body.invoiceId.trim() : '';
    if (!invoiceId) {
      throw new HttpsError('invalid-argument', 'invoiceId wajib diisi.');
    }

    const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(invoiceId);
    const invoiceSnap = await invoiceRef.get();
    if (!invoiceSnap.exists) {
      throw new HttpsError('not-found', 'Tagihan tidak ditemukan.');
    }
    const invoice = invoiceSnap.data() as Record<string, unknown>;
    if (asString(invoice.studentId) !== auth.uid) {
      throw new HttpsError('permission-denied', 'Tagihan ini bukan milik Anda.');
    }
    const status = asString(invoice.status);
    if (status === 'paid' || status === 'waived') {
      throw new HttpsError('invalid-argument', 'Tagihan sudah lunas atau dibebaskan.');
    }
    const amount = asNumber(invoice.amount);
    if (amount <= 0) {
      throw new HttpsError('invalid-argument', 'Nominal tagihan tidak valid.');
    }

    const orderId = `DIPLABS-${invoiceId}-${Date.now()}`;
    const snap = createSnapClient();
    const charge = await snap.createTransaction({
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [
        { id: invoiceId, price: amount, quantity: 1, name: 'Denda Keterlambatan' },
      ],
    });

    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.paymentTransactions).doc(orderId).set(
      stripUndefined({
        invoiceId,
        studentId: auth.uid,
        provider: 'midtrans',
        environment: 'sandbox',
        orderId,
        amount,
        status: 'pending',
        transactionTime: now,
        createdAt: now,
      })
    );
    await invoiceRef.update(
      stripUndefined({
        status: 'pending',
        latestTransactionId: orderId,
        updatedAt: now,
      })
    );

    res.status(200).json({
      transactionId: orderId,
      orderId,
      redirectUrl: charge.redirect_url,
      token: charge.token,
      status: 'pending',
    });
  } catch (error) {
    handleError(error, res);
  }
}

async function getTransactionHandler(req: Request, res: Response): Promise<void> {
  try {
    const auth = await requireAuth(req);
    const transactionId = String(req.params.transactionId ?? '');
    if (!transactionId) {
      throw new HttpsError('invalid-argument', 'transactionId wajib diisi.');
    }
    const snap = await db.collection(COLLECTIONS.paymentTransactions).doc(transactionId).get();
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Transaksi tidak ditemukan.');
    }
    const data = snap.data() as Record<string, unknown>;
    if (asString(data.studentId) !== auth.uid && auth.role !== 'aslab') {
      throw new HttpsError('permission-denied', 'Transaksi ini bukan milik Anda.');
    }
    res.status(200).json(mapTransaction(snap.id, data));
  } catch (error) {
    handleError(error, res);
  }
}

async function webhookHandler(req: Request, res: Response): Promise<void> {
  try {
    const payload = (req.body ?? {}) as MidtransNotification;
    if (!payload.order_id || !payload.signature_key) {
      res.status(400).json({ error: 'Payload notifikasi tidak valid.' });
      return;
    }
    if (!verifySignature(payload)) {
      res.status(401).json({ error: 'Signature notifikasi tidak valid.' });
      return;
    }

    const mapped = mapStatus(payload.transaction_status, payload.fraud_status);
    const transactionRef = db
      .collection(COLLECTIONS.paymentTransactions)
      .doc(payload.order_id);

    await db.runTransaction(async (transaction) => {
      const transactionSnap = await transaction.get(transactionRef);
      if (!transactionSnap.exists) return;

      const transactionData = transactionSnap.data() as Record<string, unknown>;
      const invoiceId = asString(transactionData.invoiceId);
      const invoiceRef = invoiceId
        ? db.collection(COLLECTIONS.fineInvoices).doc(invoiceId)
        : null;
      const invoiceSnap = invoiceRef ? await transaction.get(invoiceRef) : null;

      // Idempotent replay guard: a verified success is never downgraded.
      if (
        asString(transactionData.status) === 'success' &&
        transactionData.verifiedAt
      ) {
        return;
      }

      const now = new Date().toISOString();
      transaction.update(
        transactionRef,
        stripUndefined({
          status: mapped,
          verifiedAt: now,
          transactionTime: payload.transaction_time ?? transactionData.transactionTime,
          failureReason:
            mapped === 'failed' ? asString(payload.transaction_status, 'failed') : undefined,
        })
      );

      if (invoiceRef && invoiceSnap && invoiceSnap.exists) {
        const invoice = invoiceSnap.data() as Record<string, unknown>;
        const invoiceStatus = asString(invoice.status);
        if (invoiceStatus !== 'paid' && invoiceStatus !== 'waived') {
          if (mapped === 'success') {
            transaction.update(invoiceRef, { status: 'paid', paidAt: now, updatedAt: now });
          } else if (mapped === 'failed') {
            transaction.update(invoiceRef, { status: 'failed', updatedAt: now });
          } else {
            transaction.update(invoiceRef, { status: 'pending', updatedAt: now });
          }
        }
      }
    });

    res.status(200).json({ received: true });
  } catch (error) {
    handleError(error, res);
  }
}

const paymentsRouter = express.Router();
paymentsRouter.post('/midtrans/create', createPaymentHandler);
paymentsRouter.post('/midtrans/webhook', webhookHandler);
paymentsRouter.get('/:transactionId', getTransactionHandler);

// Mounted at both /api/payments (frozen contract) and /payments (direct
// function invocation where the function name already consumes the prefix).
app.use('/api/payments', paymentsRouter);
app.use('/payments', paymentsRouter);

app.get('/api/health', (_req, res) => res.status(200).json({ ok: true }));
app.get('/health', (_req, res) => res.status(200).json({ ok: true }));

export const api = onRequest(
  { cors: true, secrets: [MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY] },
  (req, res) => {
    app(req, res);
  }
);
