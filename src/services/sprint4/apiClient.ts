import { auth } from '../../firebase/config';

export type ApiErrorCode =
  | 'not-configured'
  | 'network-error'
  | 'timeout'
  | 'http-error'
  | 'unauthorized';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;

  constructor(message: string, opts?: { code?: ApiErrorCode; status?: number }) {
    super(message);
    this.name = 'ApiError';
    this.code = opts?.code ?? 'http-error';
    this.status = opts?.status;
  }
}

const DEFAULT_TIMEOUT_MS = 20000;

export function getApiBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!raw || !raw.trim()) return null;
  return raw.trim().replace(/\/+$/, '');
}

async function getFirebaseIdToken(): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

function parseBody(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractErrorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'error' in data) {
    const value = (data as { error?: unknown }).error;
    if (typeof value === 'string' && value.trim()) return value;
  }
  if (status === 401 || status === 403) {
    return 'Anda tidak memiliki akses untuk tindakan ini.';
  }
  return `Permintaan gagal (HTTP ${status}).`;
}

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  timeoutMs?: number;
  requiresAuth?: boolean;
};

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<TResponse> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(
      'Backend URL (EXPO_PUBLIC_API_BASE_URL) belum dikonfigurasi. Hubungi administrator.',
      { code: 'not-configured' }
    );
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    if (options.requiresAuth !== false) {
      const token = await getFirebaseIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const text = await response.text();
    const data = parseBody(text);

    if (!response.ok) {
      throw new ApiError(extractErrorMessage(data, response.status), {
        code: response.status === 401 ? 'unauthorized' : 'http-error',
        status: response.status,
      });
    }

    return data as TResponse;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Permintaan ke server melebihi batas waktu.', {
        code: 'timeout',
      });
    }
    throw new ApiError(
      'Gagal terhubung ke server. Periksa koneksi internet Anda.',
      { code: 'network-error' }
    );
  } finally {
    clearTimeout(timeout);
  }
}
