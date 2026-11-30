import React, { useEffect } from 'react';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../context/AuthContext';
import { AttendanceProvider } from '../context/AttendanceContext';
import { PermissionProvider } from '../context/PermissionContext';
import { NotificationProvider } from '../context/NotificationContext';
import { BillingProvider } from '../context/BillingContext';
import { LaboratoryManagementProvider } from '../context/LaboratoryManagementContext';
import { useAuth } from '../context/AuthContext';
import { normalizeRole } from '../services/sprint4/role';

const PROTECTED_AREAS = ['asisten', 'praktikan', 'asprak', 'aslab', 'maps'];

function homeForRole(role: ReturnType<typeof normalizeRole>): string {
  if (role === 'aslab') return '/aslab';
  if (role === 'asprak') return '/asprak';
  return '/praktikan';
}

function RouteGuard() {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const { authUser, authLoading } = useAuth();
  const area = segments[0];

  useEffect(() => {
    if (authLoading) return;
    const isProtectedArea = PROTECTED_AREAS.includes(String(area));
    const role = authUser ? normalizeRole(authUser.role) : null;
    let destination: string | null = null;

    if (!authUser && isProtectedArea) {
      destination = '/auth/login';
    } else if (authUser && area === 'auth') {
      destination = homeForRole(role ?? 'praktikan');
    } else if (role === 'praktikan' && (area === 'asisten' || area === 'asprak' || area === 'aslab')) {
      destination = '/praktikan';
    } else if (role === 'asprak' && (area === 'praktikan' || area === 'aslab')) {
      destination = '/asprak';
    } else if (role === 'aslab' && (area === 'praktikan' || area === 'asprak')) {
      destination = '/aslab';
    }

    // Avoid replacing the active screen with itself: it creates duplicate
    // route transitions and made the schedule flow appear to loop.
    if (destination && pathname !== destination) {
      router.replace(destination);
    }
  }, [area, authLoading, authUser, pathname, router]);

  return null;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <LaboratoryManagementProvider>
        <BillingProvider>
          <AttendanceProvider>
            <PermissionProvider>
              <NotificationProvider>
                <RouteGuard />
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerStyle: {
                  backgroundColor: '#FFFFFF',
                },
                headerTintColor: '#0F172A',
                headerTitleStyle: {
                  fontWeight: '700',
                  fontSize: 16,
                },
                headerShadowVisible: false,
                contentStyle: {
                  backgroundColor: '#F2F1ED',
                },
              }}
            >
              <Stack.Screen
                name="index"
                options={{
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="auth/login"
                options={{
                  title: 'Masuk',
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="auth/register"
                options={{
                  title: 'Daftar Akun',
                }}
              />
              <Stack.Screen
                name="asprak/index"
                options={{
                  title: 'Jadwal Praktikum',
                }}
              />
              <Stack.Screen
                name="asprak/[sessionId]"
                options={{
                  title: 'Detail Sesi',
                }}
              />
              <Stack.Screen
                name="asprak/rekap/[sessionId]"
                options={{
                  title: 'Rekap Presensi',
                }}
              />
              <Stack.Screen
                name="asprak/praktikum"
                options={{
                  title: 'Kelola Data Praktikum',
                }}
              />
              <Stack.Screen
                name="asprak/izin"
                options={{
                  title: 'Pengajuan Izin Praktikan',
                }}
              />
              <Stack.Screen
                name="aslab/index"
                options={{
                  title: 'Dashboard Aslab',
                  headerShown: false,
                }}
              />
              <Stack.Screen name="praktikan/index" options={{ headerShown: false }} />
              <Stack.Screen name="praktikan/jadwal" options={{ title: 'Jadwal Praktikum' }} />
              <Stack.Screen name="praktikan/[sessionId]" options={{ title: 'Detail Sesi' }} />
              <Stack.Screen name="praktikan/riwayat" options={{ title: 'Riwayat Presensi' }} />
              <Stack.Screen name="praktikan/izin" options={{ title: 'Pengajuan Izin' }} />
              <Stack.Screen name="maps/index" options={{ title: 'Peta Laboratorium' }} />
            </Stack>
              </NotificationProvider>
            </PermissionProvider>
          </AttendanceProvider>
        </BillingProvider>
      </LaboratoryManagementProvider>
    </AuthProvider>
  );
}
