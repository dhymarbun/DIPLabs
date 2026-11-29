import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { requireCallable } from '../lib/auth';
import { COLLECTIONS, db } from '../lib/firestore';
import { nowIso } from '../lib/time';

const RowSchema = z.object({
  rowNumber: z.number().optional(),
  normalized: z.record(z.string(), z.string()),
});

const InputSchema = z.object({
  type: z.enum(['laboratory', 'praktikan', 'asprak']),
  laboratoryId: z.string().optional(),
  rows: z.array(RowSchema),
});

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Server-side, idempotent bulk commit for the three separate import flows.
export const commitBulkImport = onCall(async (request) => {
  const auth = await requireCallable(request, ['aslab']);
  const parsed = InputSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Data impor tidak valid.');
  }

  const { type, rows, laboratoryId } = parsed.data;
  const now = nowIso();
  let committed = 0;
  let rejected = 0;

  for (const row of rows) {
    const n = row.normalized;
    try {
      if (type === 'laboratory') {
        const name = (n.name ?? '').trim();
        const courseId = (n.courseId ?? '').trim();
        if (!name || !courseId) throw new Error('name/courseId kosong.');
        const id = `${slug(courseId)}_${slug(name)}`;
        await db.collection(COLLECTIONS.laboratories).doc(id).set(
          {
            name,
            courseId,
            courseName: n.courseName ?? '',
            location: n.location || undefined,
            room: n.room || undefined,
            latitude: Number(n.latitude ?? 0),
            longitude: Number(n.longitude ?? 0),
            radiusMeters: Number(n.radiusMeters ?? 0),
            lateGraceMinutes: Number(n.lateGraceMinutes ?? 0),
            lateFeeAmount: Number(n.lateFeeAmount ?? 0),
            managedByAslabIds: [auth.uid],
            asprakIds: [],
            participantIds: [],
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        );
      } else {
        const labId = (n.laboratoryId ?? laboratoryId ?? '').trim();
        const userId = (n.userId ?? '').trim();
        if (!labId || !userId) throw new Error('laboratoryId/userId kosong.');
        const role = type === 'asprak' ? 'asprak' : 'praktikan';
        await db
          .collection(COLLECTIONS.assignments)
          .doc(`${labId}_${userId}_${role}`)
          .set(
            {
              laboratoryId: labId,
              userId,
              role,
              userName: n.userName || undefined,
              status: 'accepted',
              source: 'bulk',
              createdAt: now,
              updatedAt: now,
            },
            { merge: true }
          );
      }
      committed += 1;
    } catch {
      rejected += 1;
    }
  }

  const jobRef = await db.collection(COLLECTIONS.bulkImportJobs).add({
    type,
    uploaderId: auth.uid,
    laboratoryId: laboratoryId ?? null,
    status: rejected === 0 ? 'committed' : committed === 0 ? 'failed' : 'partial',
    totalRows: rows.length,
    acceptedRows: committed,
    rejectedRows: rejected,
    createdAt: now,
    updatedAt: now,
  });

  return { jobId: jobRef.id, type, committed, rejected };
});
