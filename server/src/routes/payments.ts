import express from 'express';
import { getAuth } from 'firebase-admin/auth';
import { db, COLLECTIONS, orderIdFor, invoiceDocId } from '../lib/firestore';
import {
  createSnapClient,
  fetchMidtransTransactionStatus,
  mapStatus,
  verifySignature,
} from '../lib/midtrans';
import { nowIso } from '../lib/time';

const router = express.Router();
router.use(express.json());

async function requireAuth(req: express.Request, res: express.Response): Promise<{ uid: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Bearer token required.' });
    return null;
  }

  const idToken = authHeader.substring(7);
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    return { uid: decoded.uid };
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
    return null;
  }
}

router.post('/midtrans/create', async (req, res) => {
  const auth = await requireAuth(req, res);
  if (!auth) return;

  const { invoiceId } = req.body ?? {};
  if (typeof invoiceId !== 'string' || !invoiceId.trim()) {
    res.status(400).json({ error: 'invoiceId wajib diisi.' });
    return;
  }

  const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(invoiceId);
  const invoiceSnap = await invoiceRef.get();
  if (!invoiceSnap.exists) {
    res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
    return;
  }

  const invoice = invoiceSnap.data() as Record<string, unknown>;
  if (invoice.studentId !== auth.uid) {
    res.status(403).json({ error: 'Tagihan ini bukan milik Anda.' });
    return;
  }

  const status = invoice.status;
  if (status === 'paid' || status === 'waived') {
    res.status(400).json({ error: 'Tagihan sudah lunas atau dibebaskan.' });
    return;
  }

  // If there is already a pending transaction, verify with Midtrans first so a paid order cannot be double-charged.
  if (status === 'pending' && typeof invoice.latestTransactionId === 'string' && invoice.latestTransactionId) {
    const prevOrderId = invoice.latestTransactionId;
    const prevRef = db.collection(COLLECTIONS.paymentTransactions).doc(prevOrderId);
    const prevSnap = await prevRef.get();
    if (prevSnap.exists) {
      const liveStatus = await fetchMidtransTransactionStatus(prevOrderId);
      if (liveStatus?.transaction_status) {
        const mapped = mapStatus(liveStatus.transaction_status, liveStatus.fraud_status);
        if (mapped === 'success') {
          await applyVerifiedStatus(
            prevRef,
            prevSnap.data() as Record<string, unknown>,
            'success',
            liveStatus.transaction_status,
            liveStatus.transaction_time
          );
          res.status(400).json({ error: 'Tagihan ini sudah terverifikasi lunas di Midtrans.' });
          return;
        }
      }
    }
  }

  const amount = Number(invoice.amount);
  if (!amount || amount <= 0) {
    res.status(400).json({ error: 'Nominal tagihan tidak valid.' });
    return;
  }

  const orderId = orderIdFor(invoiceId);
  const snap = createSnapClient();
  let redirectUrl: string | undefined;
  let token: string | undefined;

  try {
    const charge = await snap.createTransaction({
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: invoiceId.slice(0, 50), price: amount, quantity: 1, name: 'Denda Keterlambatan' }],
    });
    redirectUrl = charge.redirect_url;
    token = charge.token;
  } catch (error) {
    console.error('[payments/create] Midtrans error:', error);
    res.status(500).json({ error: 'Gagal membuat transaksi Midtrans.' });
    return;
  }

  const now = nowIso();
  await db.collection(COLLECTIONS.paymentTransactions).doc(orderId).set({
    invoiceId,
    studentId: auth.uid,
    provider: 'midtrans',
    environment: 'sandbox',
    orderId,
    amount,
    status: 'pending',
    transactionTime: now,
    createdAt: now,
  });

  await invoiceRef.update({
    status: 'pending',
    latestTransactionId: orderId,
    updatedAt: now,
  });

  res.status(200).json({
    transactionId: orderId,
    orderId,
    redirectUrl,
    token,
    status: 'pending',
  });
});

async function applyVerifiedStatus(
  transactionRef: FirebaseFirestore.DocumentReference,
  transactionData: Record<string, unknown>,
  mapped: 'success' | 'failed' | 'pending',
  rawTransactionStatus?: string,
  transactionTime?: string
): Promise<{
  status: 'success' | 'failed' | 'pending';
  verifiedAt?: string;
  transactionTime?: string;
  failureReason?: string;
}> {
  if (transactionData.status === 'success' && transactionData.verifiedAt) {
    return {
      status: 'success',
      verifiedAt: String(transactionData.verifiedAt),
      transactionTime: transactionData.transactionTime
        ? String(transactionData.transactionTime)
        : undefined,
    };
  }

  const now = nowIso();
  const nextTxTime =
    transactionTime ||
    (transactionData.transactionTime
      ? String(transactionData.transactionTime)
      : undefined);

  const txUpdate: Record<string, unknown> = {
    status: mapped,
    verifiedAt: now,
  };
  if (nextTxTime) {
    txUpdate.transactionTime = nextTxTime;
  }
  if (mapped === 'failed') {
    txUpdate.failureReason = rawTransactionStatus || 'failed';
  }

  await transactionRef.update(txUpdate);

  const invoiceId = String(transactionData.invoiceId || '');
  if (invoiceId) {
    const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(invoiceId);
    const invoiceSnap = await invoiceRef.get();
    if (invoiceSnap.exists) {
      const invoice = invoiceSnap.data() as Record<string, unknown>;
      const invoiceStatus = String(invoice.status || '');
      if (invoiceStatus !== 'paid' && invoiceStatus !== 'waived') {
        if (mapped === 'success') {
          await invoiceRef.update({ status: 'paid', paidAt: now, updatedAt: now });
        } else if (mapped === 'failed') {
          await invoiceRef.update({ status: 'failed', updatedAt: now });
        } else {
          await invoiceRef.update({ status: 'pending', updatedAt: now });
        }
      }
    }
  }

  return {
    status: mapped,
    verifiedAt: now,
    transactionTime: nextTxTime,
    failureReason:
      mapped === 'failed' ? rawTransactionStatus || 'failed' : undefined,
  };
}

router.get('/:transactionId', async (req, res) => {
  const auth = await requireAuth(req, res);
  if (!auth) return;

  const transactionId = String(req.params.transactionId ?? '');
  if (!transactionId) {
    res.status(400).json({ error: 'transactionId wajib diisi.' });
    return;
  }

  const transactionRef = db
    .collection(COLLECTIONS.paymentTransactions)
    .doc(transactionId);
  const snap = await transactionRef.get();
  if (!snap.exists) {
    res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    return;
  }

  const data = snap.data() as Record<string, unknown>;
  if (data.studentId !== auth.uid) {
    res.status(403).json({ error: 'Transaksi ini bukan milik Anda.' });
    return;
  }

  let status = String(data.status || 'pending') as
    | 'success'
    | 'failed'
    | 'pending';
  let transactionTime = data.transactionTime
    ? String(data.transactionTime)
    : undefined;
  let verifiedAt = data.verifiedAt ? String(data.verifiedAt) : undefined;
  let failureReason = data.failureReason
    ? String(data.failureReason)
    : undefined;

  // Query Midtrans Status API server-side when still pending so local dev / delayed webhooks still verify accurately.
  if (status === 'pending') {
    const orderId = String(data.orderId || transactionId);
    const liveStatus = await fetchMidtransTransactionStatus(orderId);
    if (liveStatus?.transaction_status) {
      const mapped = mapStatus(
        liveStatus.transaction_status,
        liveStatus.fraud_status
      );
      if (mapped !== 'pending') {
        const applied = await applyVerifiedStatus(
          transactionRef,
          data,
          mapped,
          liveStatus.transaction_status,
          liveStatus.transaction_time
        );
        status = applied.status;
        verifiedAt = applied.verifiedAt;
        transactionTime = applied.transactionTime;
        failureReason = applied.failureReason;
      }
    }
  }

  res.status(200).json({
    id: snap.id,
    invoiceId: data.invoiceId,
    studentId: data.studentId,
    provider: 'midtrans',
    environment: 'sandbox',
    orderId: data.orderId,
    amount: Number(data.amount),
    status,
    transactionTime,
    verifiedAt,
    failureReason,
  });
});

router.post('/midtrans/webhook', async (req, res) => {
  const payload = req.body as any;
  if (!payload?.order_id || !payload?.signature_key) {
    res.status(400).json({ error: 'Payload notifikasi tidak valid.' });
    return;
  }

  if (!verifySignature(payload)) {
    res.status(401).json({ error: 'Signature notifikasi tidak valid.' });
    return;
  }

  const mapped = mapStatus(payload.transaction_status, payload.fraud_status);
  const transactionRef = db.collection(COLLECTIONS.paymentTransactions).doc(payload.order_id);

  try {
    const transactionSnap = await transactionRef.get();
    if (!transactionSnap.exists) {
      res.status(200).json({ received: true });
      return;
    }

    const transactionData = transactionSnap.data() as Record<string, unknown>;
    await applyVerifiedStatus(
      transactionRef,
      transactionData,
      mapped,
      payload.transaction_status,
      payload.transaction_time
    );

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('[payments/webhook] error:', error);
    res.status(500).json({ error: 'Gagal memproses webhook.' });
  }
});

export default router;