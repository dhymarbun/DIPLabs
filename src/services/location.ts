import { collection, onSnapshot } from 'firebase/firestore';
import * as ExpoLocation from 'expo-location';
import { Platform } from 'react-native';
import { db, isFirebaseConfigured } from '../firebase/config';
import { Laboratory, GeoCoordinates, LocationCheckResult, LocationPermissionStatus } from '../types/location';

type GeolocationPosition = { coords: { latitude: number; longitude: number } };
type GeolocationError = { code: number };

let cachedCoords: { coords: GeoCoordinates; updatedAt: number } | null = null;

export function updateCachedLocation(coords: GeoCoordinates): void {
  if (Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)) {
    cachedCoords = { coords, updatedAt: Date.now() };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label = 'timeout'): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(label)), ms)),
  ]);
}

export function calculateDistanceMeters(a: GeoCoordinates, b: GeoCoordinates): number {
  const radius = 6371000;
  const radians = (value: number) => (value * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

async function ensureForegroundLocationPermission(): Promise<boolean> {
  const existing = await withTimeout(
    ExpoLocation.getForegroundPermissionsAsync(),
    2000,
    'perm-check-timeout',
  );
  if (existing.status === ExpoLocation.PermissionStatus.GRANTED) {
    return true;
  }
  const requested = await ExpoLocation.requestForegroundPermissionsAsync();
  return requested.status === ExpoLocation.PermissionStatus.GRANTED;
}

export function requestLocation(): Promise<GeoCoordinates> {
  if (Platform.OS === 'web') {
    const geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geolocation) return Promise.reject(new Error('location-unavailable'));
    return new Promise((resolve, reject) => geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) => reject(new Error(error.code === 1 ? 'permission-denied' : 'location-unavailable')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    ));
  }
  return ensureForegroundLocationPermission().then(async (granted) => {
    if (!granted) throw new Error('permission-denied');
    const enabled = await withTimeout(
      ExpoLocation.hasServicesEnabledAsync(),
      2000,
      'services-check-timeout',
    );
    if (!enabled) throw new Error('location-disabled');

    // If we already have a fresh in-memory fix (within 30s), use it immediately.
    if (cachedCoords && Date.now() - cachedCoords.updatedAt < 30000) {
      return cachedCoords.coords;
    }

    try {
      const recentKnown = await withTimeout(
        ExpoLocation.getLastKnownPositionAsync({ maxAge: 30000 }),
        1500,
        'lastknown-timeout',
      );
      if (recentKnown) {
        const coords = {
          latitude: recentKnown.coords.latitude,
          longitude: recentKnown.coords.longitude,
        };
        updateCachedLocation(coords);
        return coords;
      }
    } catch {
      // ignore timeout on getLastKnownPositionAsync
    }

    try {
      const position = await withTimeout(
        ExpoLocation.getCurrentPositionAsync({
          accuracy: ExpoLocation.Accuracy.Balanced,
        }),
        5000,
        'location-timeout',
      );
      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      updateCachedLocation(coords);
      return coords;
    } catch {
      try {
        const anyLastKnown = await withTimeout(
          ExpoLocation.getLastKnownPositionAsync({}),
          1500,
          'fallback-timeout',
        );
        if (anyLastKnown) {
          const coords = {
            latitude: anyLastKnown.coords.latitude,
            longitude: anyLastKnown.coords.longitude,
          };
          updateCachedLocation(coords);
          return coords;
        }
      } catch {
        // ignore
      }
      if (cachedCoords) {
        return cachedCoords.coords;
      }
      throw new Error('location-unavailable');
    }
  });
}

export function watchDeviceLocation(
  onLocation: (location: GeoCoordinates) => void,
  onError?: (error: LocationPermissionStatus) => void,
): () => void {
  if (Platform.OS === 'web') {
    const geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geolocation) { onError?.('unavailable'); return () => undefined; }
    const watchId = geolocation.watchPosition(
      (position) => onLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) => onError?.(error.code === 1 ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => geolocation.clearWatch(watchId);
  }
  let cancelled = false;
  let subscription: ExpoLocation.LocationSubscription | undefined;
  void (async () => {
    try {
      const granted = await ensureForegroundLocationPermission();
      if (cancelled) return;
      if (!granted) return onError?.('denied');
      if (!(await withTimeout(ExpoLocation.hasServicesEnabledAsync(), 2000, 'services-check-timeout'))) return onError?.('unavailable');
      if (cancelled) return;
      const lastKnown = await ExpoLocation.getLastKnownPositionAsync({});
      if (lastKnown && !cancelled) {
        onLocation({
          latitude: lastKnown.coords.latitude,
          longitude: lastKnown.coords.longitude,
        });
      }
      const sub = await ExpoLocation.watchPositionAsync(
        { accuracy: ExpoLocation.Accuracy.Balanced, timeInterval: 4000, distanceInterval: 2 },
        (position) => {
          if (!cancelled) onLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        },
      );
      if (cancelled) {
        try { sub.remove(); } catch { /* ignore */ }
        return;
      }
      subscription = sub;
    } catch {
      if (!cancelled) onError?.('unavailable');
    }
  })();
  return () => {
    cancelled = true;
    try {
      subscription?.remove();
    } catch {
      /* ignore */
    }
    subscription = undefined;
  };
}

export function subscribeLaboratories(
  onChange: (laboratories: Laboratory[]) => void,
  onError?: (error: Error) => void,
): () => void {
  if (!isFirebaseConfigured) {
    onChange([]);
    return () => undefined;
  }
  return onSnapshot(collection(db, 'laboratories'), (snapshot) => {
    onChange(snapshot.docs.map((item) => {
      const data = item.data();
      return {
        id: item.id,
        name: String(data.name ?? ''),
        room: String(data.room ?? ''),
        description: data.description ? String(data.description) : undefined,
        latitude: Number(data.latitude ?? 0),
        longitude: Number(data.longitude ?? 0),
        radiusMeters: Number(data.radiusMeters ?? 0),
        updatedAt: String(data.updatedAt ?? ''),
      };
    }));
  }, onError);
}

export async function validateLocation(laboratory: Laboratory | undefined): Promise<LocationCheckResult> {
  if (!laboratory || laboratory.radiusMeters <= 0) {
    return { ok: false, reason: 'lab-location-not-configured', message: 'Lokasi laboratorium belum dikonfigurasi.' };
  }
  try {
    const userCoords = await requestLocation();
    const distanceMeters = calculateDistanceMeters(userCoords, laboratory);
    if (distanceMeters > laboratory.radiusMeters) {
      return { ok: false, reason: 'out-of-radius', distanceMeters, radiusMeters: laboratory.radiusMeters, message: `Anda berada ${Math.round(distanceMeters)} m dari laboratorium (radius ${laboratory.radiusMeters} m).` };
    }
    return { ok: true, userCoords, distanceMeters, radiusMeters: laboratory.radiusMeters };
  } catch (error) {
    const code = error instanceof Error ? error.message : 'location-unavailable';
    const reason = code === 'permission-denied' ? 'permission-denied' : code === 'location-disabled' ? 'location-disabled' : 'location-unavailable';
    return { ok: false, reason, message: reason === 'permission-denied' ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk presensi.' : reason === 'location-disabled' ? 'Layanan lokasi perangkat sedang mati.' : 'Lokasi perangkat belum tersedia.' };
  }
}
