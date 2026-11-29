import { COLLECTIONS, db, stripUndefined } from './firestore';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

// Sends push notifications to the stored Expo push tokens of the recipients
// and records an audit log in the `notifications` collection. FCM tokens that
// are not Expo tokens cannot be delivered without FCM credentials, so they are
// logged but skipped.
export async function sendPushToUsers(
  recipientIds: string[],
  title: string,
  body: string,
  data: Record<string, unknown>
): Promise<void> {
  if (recipientIds.length === 0) return;

  const tokens = new Set<string>();
  const snapshots = await Promise.all(
    recipientIds.map((id) => db.collection(COLLECTIONS.users).doc(id).get())
  );

  for (const snap of snapshots) {
    if (!snap.exists) continue;
    const stored = snap.get('fcmTokens');
    if (Array.isArray(stored)) {
      for (const token of stored) {
        if (typeof token === 'string' && token) tokens.add(token);
      }
    }
  }

  const now = new Date().toISOString();
  await db.collection(COLLECTIONS.notifications).add(
    stripUndefined({
      recipientIds,
      title,
      body,
      data,
      type: typeof data.type === 'string' ? data.type : 'general',
      sentVia: 'expo',
      status: tokens.size > 0 ? 'sent' : 'failed',
      createdAt: now,
    })
  );

  const expoTokens = [...tokens].filter(
    (token) =>
      token.startsWith('ExponentPushToken') || token.startsWith('ExpoPushToken')
  );
  if (expoTokens.length === 0) return;

  const messages = expoTokens.map((to) => ({ to, title, body, data, sound: 'default' }));
  try {
    await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (error) {
    console.error('[push] failed to deliver notification', error);
  }
}
