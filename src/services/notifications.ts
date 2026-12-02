import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import { FCMTokenData, NotificationPayload } from '../types/notification';
import { normalizeRole } from './sprint4/role';

export type NotificationLog = {
  id: string;
  recipientIds: string[];
  title: string;
  body: string;
  data: NotificationPayload;
  sentVia: 'expo' | 'fcm' | 'local';
  status: 'sent' | 'failed' | 'delivered';
  createdAt: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function requestNotificationPermissionsAsync(): Promise<Notifications.NotificationPermissionsStatus> {
  console.log('[DIPLabs notifications] device:', Device.isDevice);
  if (!Device.isDevice) {
    const current = await Notifications.getPermissionsAsync();
    return { ...current, status: Notifications.PermissionStatus.DENIED, granted: false };
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === Notifications.PermissionStatus.GRANTED) return current;
  return Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
}

export async function getExpoPushTokenAsync(): Promise<string | null> {
  if (!Device.isDevice) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  console.log('[DIPLabs notifications] EAS projectId:', projectId ?? '(missing)');
  if (!projectId) throw new Error('EAS projectId tidak tersedia di konfigurasi Expo.');
  const result = await Notifications.getExpoPushTokenAsync({ projectId });
  console.log('[DIPLabs notifications] Expo push token received:', Boolean(result.data));
  return result.data;
}

export async function saveTokenToUser(uid: string, tokenData: FCMTokenData): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!isFirebaseConfigured) return { ok: false, error: 'Firebase belum dikonfigurasi.' };
    const token = tokenData.expoPushToken ?? tokenData.fcmToken;
    if (!token) return { ok: false, error: 'Token push kosong.' };
    await updateDoc(doc(db, 'users', uid), {
      fcmTokens: arrayUnion(token),
      updatedAt: serverTimestamp(),
    });
    console.log('[DIPLabs notifications] token saved for user:', uid);
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan token push.';
    console.error('[DIPLabs notifications] saveTokenToUser failed:', msg);
    return { ok: false, error: msg };
  }
}

export function createNotificationPayload(
  type: NotificationPayload['type'],
  options: Partial<NotificationPayload> = {}
): NotificationPayload {
  return { type, ...options };
}

export function generateNotificationTitle(payload: NotificationPayload): string {
  if (payload.type === 'session_opened') return `Sesi Dibuka: ${payload.sessionName ?? 'Praktikum'}`;
  if (payload.type === 'schedule_updated') return `Jadwal Diubah: ${payload.sessionName ?? 'Praktikum'}`;
  if (payload.type === 'invoice_created') return 'Denda Keterlambatan Baru';
  if (payload.type === 'payment_success') return 'Pembayaran Berhasil';
  if (payload.type === 'payment_failed') return 'Pembayaran Gagal';
  if (payload.type === 'payment_follow_up') return 'Pembayaran Menunggu';
  return `Izin ${payload.decision === 'approved' ? 'Disetujui' : 'Ditolak'}`;
}

export function generateNotificationBody(payload: NotificationPayload): string {
  if (payload.type === 'session_opened') return `Sesi ${payload.sessionName ?? 'praktikum'} telah dibuka.`;
  if (payload.type === 'schedule_updated') return `Jadwal ${payload.sessionName ?? 'praktikum'} telah diperbarui.`;
  const amount = typeof payload.amount === 'number' ? `Rp${payload.amount.toLocaleString('id-ID')}` : 'denda';
  if (payload.type === 'invoice_created') return `Anda memiliki denda ${amount} untuk sesi praktikum.`;
  if (payload.type === 'payment_success') return `Pembayaran ${amount} telah diverifikasi.`;
  if (payload.type === 'payment_failed') return `Pembayaran ${amount} gagal. Silakan coba lagi.`;
  if (payload.type === 'payment_follow_up') return `Pembayaran ${amount} masih diproses.`;
  return `Pengajuan izin Anda telah ${payload.decision === 'approved' ? 'disetujui' : 'ditolak'}.`;
}

export async function sendPushNotificationToUsers(
  recipientIds: string[],
  payload: NotificationPayload
): Promise<NotificationLog[]> {
  const logs: NotificationLog[] = [];
  if (!isFirebaseConfigured) return logs;
  const tokens: string[] = [];
  for (const uid of recipientIds) {
    const snapshot = await getDoc(doc(db, 'users', uid));
    const values = snapshot.data()?.fcmTokens;
    if (Array.isArray(values)) tokens.push(...values.filter((value): value is string => typeof value === 'string'));
  }
  if (tokens.length === 0) return logs;
  const messages = tokens.map((token) => ({
    to: token,
    title: generateNotificationTitle(payload),
    body: generateNotificationBody(payload),
    data: payload,
    sound: 'default',
    priority: 'high',
    channelId: 'diplabs-default',
  }));
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  });
  const result = (await response.json()) as { data?: Array<{ status?: string }> };
  (result.data ?? []).forEach((item, index) => logs.push({
    id: `log-${Date.now()}-${index}`,
    recipientIds: [recipientIds[index] ?? ''],
    title: generateNotificationTitle(payload),
    body: generateNotificationBody(payload),
    data: payload,
    sentVia: 'expo',
    status: item.status === 'ok' ? 'sent' : 'failed',
    createdAt: new Date().toISOString(),
  }));
  return logs;
}

export async function scheduleLocalNotification(payload: NotificationPayload): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: { title: generateNotificationTitle(payload), body: generateNotificationBody(payload), data: payload, sound: 'default' },
    trigger: null,
  });
}

export function setupNotificationListeners(
  onNotificationReceived: (notification: Notifications.Notification) => void,
  onNotificationResponse: (response: Notifications.NotificationResponse) => void
): () => void {
  const received = Notifications.addNotificationReceivedListener(onNotificationReceived);
  const response = Notifications.addNotificationResponseReceivedListener(onNotificationResponse);
  return () => { received.remove(); response.remove(); };
}

export function handleNotificationResponse(
  response: Notifications.NotificationResponse,
  router: { push: (href: string) => void },
  authUser: { role: string } | null
): void {
  const data = response.notification.request.content.data as NotificationPayload;
  const role = normalizeRole(authUser?.role);

  if (data.type === 'permission_reviewed') {
    if (role === 'praktikan') router.push('/praktikan/izin');
    else if (role === 'aslab') router.push('/aslab');
    else router.push('/asprak/izin');
    return;
  }

  if (
    data.type === 'invoice_created' ||
    data.type === 'payment_success' ||
    data.type === 'payment_failed' ||
    data.type === 'payment_follow_up'
  ) {
    if (role === 'praktikan') router.push('/praktikan/tagihan');
    else if (role === 'aslab') router.push('/aslab/dashboard');
    else router.push('/asprak');
    return;
  }

  if (data.sessionId) {
    if (role === 'praktikan') router.push(`/praktikan/${data.sessionId}`);
    else if (role === 'aslab') router.push('/aslab');
    else router.push(`/asprak/${data.sessionId}`);
  }
}

export async function registerForPushNotificationsAsync(uid: string): Promise<{ expoPushToken: string | null; permissionStatus: Notifications.NotificationPermissionsStatus }> {
  const permissionStatus = await requestNotificationPermissionsAsync();
  if (permissionStatus.status !== Notifications.PermissionStatus.GRANTED) return { expoPushToken: null, permissionStatus };
  const expoPushToken = await getExpoPushTokenAsync();
  if (expoPushToken) {
    const result = await saveTokenToUser(uid, { expoPushToken, platform: Platform.OS as 'ios' | 'android', updatedAt: new Date().toISOString() });
    if (!result.ok) {
      console.warn('[DIPLabs notifications] Token obtained but failed to save to Firestore:', result.error);
    }
  }
  return { expoPushToken, permissionStatus };
}

export async function createNotificationLogDoc(log: Omit<NotificationLog, 'id'>): Promise<string> {
  if (!isFirebaseConfigured) return `local-${Date.now()}`;
  const reference = await addDoc(collection(db, 'notifications'), { ...log, createdAt: serverTimestamp() });
  return reference.id;
}
