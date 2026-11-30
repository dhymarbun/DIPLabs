import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import paymentsRouter from './routes/payments';
import attendanceRouter from './routes/attendance';
import permissionsRouter from './routes/permissions';
import { db, COLLECTIONS, attendanceDocId, invoiceDocId } from './lib/firestore';
import { computeTiming, nowIso } from './lib/time';
import { processAttendanceCreation, processPermissionApproval } from './utils/invoice';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/payments', paymentsRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/permissions', permissionsRouter);

app.get('/health', (_req, res) => res.status(200).json({ ok: true }));
app.get('/api/health', (_req, res) => res.status(200).json({ ok: true }));

function formatIdr(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

async function sendNotification(recipientIds: string[], title: string, body: string, data: Record<string, unknown>): Promise<void> {
  if (recipientIds.length === 0) return;
  try {
    const batch = db.batch();
    for (const uid of recipientIds) {
      const logRef = db.collection(COLLECTIONS.notifications).doc();
      batch.set(logRef, {
        recipientIds: [uid],
        title,
        body,
        data,
        sentVia: 'local',
        status: 'sent',
        createdAt: nowIso(),
      });
    }
    await batch.commit();
    console.log(`[notifications] sent to ${recipientIds.length} users: ${title}`);
  } catch (error) {
    console.error('[notifications] failed:', error);
  }
}

async function processAttendanceOnCreate(attendanceId: string): Promise<void> {
  const [sessionId, studentId] = attendanceId.split('_');
  if (!sessionId || !studentId) return;

  console.log(`[attendance] processing new attendance: ${attendanceId}`);
  await processAttendanceCreation(sessionId, studentId);

  if (studentId) {
    const attendanceRef = db.collection(COLLECTIONS.attendance).doc(attendanceId);
    const snap = await attendanceRef.get();
    if (snap.exists) {
      const data = snap.data() as Record<string, unknown>;
      if (data.timing === 'late' && data.fineInvoiceId) {
        const amount = Number(data.fineAmount || 0);
        await sendNotification(
          [studentId],
          'Denda Keterlambatan Baru',
          `Anda memiliki denda ${formatIdr(amount)} untuk sesi praktikum.`,
          {
            type: 'invoice_created',
            sessionId,
            invoiceId: data.fineInvoiceId,
            studentId,
            amount,
          }
        );
      }
    }
  }
}

async function processPermissionOnUpdate(requestId: string): Promise<void> {
  const snap = await db.collection(COLLECTIONS.permissionRequests).doc(requestId).get();
  if (!snap.exists) return;

  const data = snap.data() as Record<string, unknown>;
  if (data.status !== 'approved') return;

  const sessionId = String(data.sessionId || '');
  const studentId = String(data.studentId || '');
  if (!sessionId || !studentId) return;

  console.log(`[permission] processing approved permission: ${requestId}`);
  await processPermissionApproval(sessionId, studentId);

  await sendNotification(
    [studentId],
    'Izin Disetujui',
    `Pengajuan izin Anda telah disetujui.`,
    {
      type: 'permission_reviewed',
      sessionId,
      decision: 'approved',
      studentId,
    }
  );
}

async function processPaymentOnUpdate(transactionId: string): Promise<void> {
  const snap = await db.collection(COLLECTIONS.paymentTransactions).doc(transactionId).get();
  if (!snap.exists) return;

  const data = snap.data() as Record<string, unknown>;
  const status = String(data.status || '');
  if (status === 'pending') return;

  const studentId = String(data.studentId || '');
  const amount = Number(data.amount || 0);
  const invoiceId = String(data.invoiceId || '');

  if (status === 'success') {
    await sendNotification(
      [studentId],
      'Pembayaran Berhasil',
      `Pembayaran ${formatIdr(amount)} telah diverifikasi.`,
      {
        type: 'payment_success',
        invoiceId,
        transactionId,
        studentId,
        amount,
      }
    );
  } else if (status === 'failed') {
    await sendNotification(
      [studentId],
      'Pembayaran Gagal',
      `Pembayaran ${formatIdr(amount)} gagal. Silakan coba lagi.`,
      {
        type: 'payment_failed',
        invoiceId,
        transactionId,
        studentId,
        amount,
      }
    );
  }
}

function startListeners(): void {
  console.log('[server] starting Firestore listeners...');

  db.collection(COLLECTIONS.attendance).onSnapshot((snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        processAttendanceOnCreate(change.doc.id).catch(console.error);
      }
    });
  });

  db.collection(COLLECTIONS.permissionRequests).onSnapshot((snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'modified') {
        processPermissionOnUpdate(change.doc.id).catch(console.error);
      }
    });
  });

  db.collection(COLLECTIONS.paymentTransactions).onSnapshot((snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'modified') {
        processPaymentOnUpdate(change.doc.id).catch(console.error);
      }
    });
  });

  console.log('[server] Firestore listeners active');
}

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
  console.log(`[server] API endpoints:`);
  console.log(`  POST   /api/payments/midtrans/create`);
  console.log(`  GET    /api/payments/:transactionId`);
  console.log(`  POST   /api/payments/midtrans/webhook`);
  console.log(`  GET    /health`);
  startListeners();
});