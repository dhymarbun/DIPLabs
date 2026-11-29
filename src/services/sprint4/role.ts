import type { Sprint4Role } from '../../types/sprint4';

// Maps the legacy `asisten` role (PERTEMUAN 1-3) to the Sprint 4 `asprak`
// role at the auth boundary. Never coerces an unknown role into `praktikan`
// silently for staff-like values; only genuinely unknown values fall back.
export function normalizeRole(raw: unknown): Sprint4Role {
  if (raw === 'aslab') return 'aslab';
  if (raw === 'asprak' || raw === 'asisten') return 'asprak';
  return 'praktikan';
}

export function isAslab(raw: unknown): boolean {
  return normalizeRole(raw) === 'aslab';
}

export function isAsprak(raw: unknown): boolean {
  return normalizeRole(raw) === 'asprak';
}

export function isPraktikan(raw: unknown): boolean {
  return normalizeRole(raw) === 'praktikan';
}

// Staff roles see and operate practical data. Used by contexts that predate
// Sprint 4 so that `asprak`/`aslab` are not accidentally treated as students.
export function isStaffRole(raw: unknown): boolean {
  const role = normalizeRole(raw);
  return role === 'asprak' || role === 'aslab';
}

export function canManageLab(
  role: unknown,
  managedByAslabIds: string[] | undefined,
  uid: string | undefined
): boolean {
  if (!isAslab(role) || !uid) return false;
  return Boolean(managedByAslabIds?.includes(uid));
}
