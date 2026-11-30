import express from 'express';
import { getAuth } from 'firebase-admin/auth';
import { db, COLLECTIONS } from '../lib/firestore';
import { processAttendanceCreation } from '../utils/invoice';

const router = express.Router();
router.use(express.json());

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
        createdAt: new Date().toISOString(),
      });
    }
    await batch.commit();
    console.log(`[notifications] sent to ${recipientIds.length} users: ${title}`);
  } catch (error) {
    console.error('[notifications] failed:', error);
  }
}

async function requireAuth(req: express.Request, res: express.Response): Promise<{ uid: string; role: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Bearer token required.' });
    return null;
  }

  const idToken = authHeader.substring(7);
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    return { uid: decoded.uid, role: String(decoded.role ?? '') };
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
    return null;
  }
}

// Process attendance creation: compute timing, create invoice if late.
// Idempotent: safe to call multiple times for the same attendance doc.
router.post('/process', async (req, res) => {
  const auth = await requireAuth(req, res);
  if (!auth) return;

  const { sessionId, studentId } = req.body ?? {};
  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    res.status(400).json({ error: 'sessionId wajib diisi.' });
    return;
  }
  if (typeof studentId !== 'string' || !studentId.trim()) {
    res.status(400).json({ error: 'studentId wajib diisi.' });
    return;
  }

  // Authorization: student can process own attendance; staff can process any.
  const staffRoles = ['asprak', 'aslab', 'asisten'];
  const isStaff = staffRoles.includes(auth.role);
  if (!isStaff && auth.uid !== studentId) {
    res.status(403).json({ error: 'Hanya dapat memproses presensi milik sendiri.' });
    return;
  }

  try {
    await processAttendanceCreation(sessionId, studentId);

    // Send invoice_created notification if late invoice was created
    try {
      const attendanceRef = db.collection(COLLECTIONS.attendance).doc(`${sessionId}_${studentId}`);
      const snap = await attendanceRef.get();
      if (snap.exists) {
        const data = snap.data() as Record<string, unknown>;
        if (data.timing === 'late' && data.fineInvoiceId) {
          const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(String(data.fineInvoiceId));
          const invoiceSnap = await invoiceRef.get();
          const amount = invoiceSnap.exists ? Number((invoiceSnap.data() as Record<string, unknown>).amount || 0) : 0;
          await sendNotification(
            [studentId],
            'Denda Keterlambatan Baru',
            `Anda memiliki denda Rp${amount.toLocaleString('id-ID')} untuk sesi praktikum.`,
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
    } catch (notifyErr) {
      console.error('[attendance/process] notification error:', notifyErr);
    }

    res.status(200).json({ received: true, sessionId, studentId });
  } catch (error) {
    console.error('[attendance/process] error:', error);
    res.status(500).json({ error: 'Gagal memproses presensi.' });
  }
});

export default router;
