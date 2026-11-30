import express from 'express';
import { getAuth } from 'firebase-admin/auth';
import { db, COLLECTIONS } from '../lib/firestore';
import { processPermissionApproval } from '../utils/invoice';

const router = express.Router();
router.use(express.json());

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

// Process permission approval: create/mark excused absence, waive invoice.
// Idempotent: safe to call multiple times.
router.post('/process-approval', async (req, res) => {
  const auth = await requireAuth(req, res);
  if (!auth) return;

  const { sessionId, studentId, decision } = req.body ?? {};
  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    res.status(400).json({ error: 'sessionId wajib diisi.' });
    return;
  }
  if (typeof studentId !== 'string' || !studentId.trim()) {
    res.status(400).json({ error: 'studentId wajib diisi.' });
    return;
  }
  if (typeof decision !== 'string' || (decision !== 'approved' && decision !== 'rejected')) {
    res.status(400).json({ error: 'decision wajib diisi (approved/rejected).' });
    return;
  }

  // Only staff (asprak/aslab/asisten) can process permission approvals.
  const staffRoles = ['asprak', 'aslab', 'asisten'];
  if (!staffRoles.includes(auth.role)) {
    res.status(403).json({ error: 'Hanya asisten laboratorium yang dapat memproses persetujuan izin.' });
    return;
  }

  try {
    await processPermissionApproval(sessionId, studentId);

    if (decision === 'approved') {
      await sendNotification(
        [studentId],
        'Izin Disetujui',
        'Pengajuan izin Anda telah disetujui.',
        {
          type: 'permission_reviewed',
          sessionId,
          decision: 'approved',
          studentId,
        }
      );
    }

    res.status(200).json({ received: true, sessionId, studentId, decision });
  } catch (error) {
    console.error('[permissions/process-approval] error:', error);
    res.status(500).json({ error: 'Gagal memproses persetujuan izin.' });
  }
});

export default router;