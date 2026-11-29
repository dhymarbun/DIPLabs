import { getAuth } from 'firebase-admin/auth';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { db, COLLECTIONS, asString } from './firestore';

// Minimal shape shared by Express requests and Firebase HTTPS requests.
export type AuthRequestLike = {
  headers: Record<string, string | string[] | undefined>;
};

export type Sprint4Role = 'praktikan' | 'asprak' | 'aslab';

export type AuthContext = {
  uid: string;
  role: Sprint4Role;
};

export function normalizeRole(raw: unknown): Sprint4Role {
  if (raw === 'aslab') return 'aslab';
  if (raw === 'asprak' || raw === 'asisten') return 'asprak';
  return 'praktikan';
}

export async function getUserRole(uid: string): Promise<Sprint4Role | null> {
  const snap = await db.collection(COLLECTIONS.users).doc(uid).get();
  if (!snap.exists) return null;
  return normalizeRole(snap.get('role'));
}

function bearerToken(req: AuthRequestLike): string {
  const header = req.headers.authorization ?? req.headers.Authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length).trim();
  }
  return '';
}

async function resolveAuth(uid: string | undefined): Promise<AuthContext> {
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Token autentikasi tidak ditemukan.');
  }
  const role = await getUserRole(uid);
  if (!role) {
    throw new HttpsError('permission-denied', 'Profil pengguna tidak ditemukan.');
  }
  return { uid, role };
}

export async function requireAuth(req: AuthRequestLike): Promise<AuthContext> {
  const token = bearerToken(req);
  if (!token) {
    throw new HttpsError('unauthenticated', 'Token autentikasi tidak ditemukan.');
  }
  let uid: string;
  try {
    const decoded = await getAuth().verifyIdToken(token);
    uid = decoded.uid;
  } catch {
    throw new HttpsError('unauthenticated', 'Token tidak valid atau kedaluwarsa.');
  }
  return resolveAuth(uid);
}

export async function requireRole(
  req: AuthRequestLike,
  roles: Sprint4Role[]
): Promise<AuthContext> {
  const context = await requireAuth(req);
  if (!roles.includes(context.role)) {
    throw new HttpsError('permission-denied', 'Peran Anda tidak diizinkan untuk tindakan ini.');
  }
  return context;
}

export async function requireCallable(
  request: CallableRequest,
  roles: Sprint4Role[]
): Promise<AuthContext> {
  const context = await resolveAuth(request.auth?.uid);
  if (!roles.includes(context.role)) {
    throw new HttpsError('permission-denied', 'Peran Anda tidak diizinkan untuk tindakan ini.');
  }
  return context;
}

export function assertOwnership(
  ownerId: string | undefined,
  uid: string,
  message = 'Anda tidak memiliki akses ke data ini.'
): void {
  if (!ownerId || ownerId !== uid) {
    throw new HttpsError('permission-denied', message);
  }
}

export function readString(data: Record<string, unknown>, key: string): string {
  return asString(data[key]);
}
