import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { AttendanceProvider } from '../context/AttendanceContext';
import { PermissionProvider } from '../context/PermissionContext';
import { NotificationProvider } from '../context/NotificationContext';
import { BillingProvider } from '../context/BillingContext';
import { LaboratoryManagementProvider } from '../context/LaboratoryManagementContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import {
  AppBottomNav,
  getTabSlideAnimation,
  setTabSlideAnimation,
} from '../components/shared/AppBottomNav';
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

    if (destination && pathname !== destination) {
      router.replace(destination);
    }
  }, [area, authLoading, authUser, pathname, router]);

  return null;
}

function ThemedAppShell() {
  const { isDark, colors } = useTheme();
  const pathname = usePathname();

  useEffect(() => {
    const timer = setTimeout(() => {
      setTabSlideAnimation('slide_from_right');
    }, 300);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={styles.stackWrap}>
        <Stack
          screenOptions={() => ({
            animation: getTabSlideAnimation(),
            animationTypeForReplace: 'push',
            animationDuration: 240,
            headerStyle: {
              backgroundColor: colors.surface,
            },
            headerTintColor: colors.ink,
            headerTitleStyle: {
              fontWeight: '700',
              fontSize: 16,
              color: colors.ink,
            },
            headerShadowVisible: false,
            contentStyle: {
              backgroundColor: colors.canvas,
            },
          })}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="auth/login" options={{ title: 'Masuk', headerShown: false }} />
          <Stack.Screen name="auth/register" options={{ title: 'Daftar Akun' }} />
          <Stack.Screen name="asprak/index" options={{ title: 'Beranda Asprak', headerShown: false }} />
          <Stack.Screen name="asprak/[sessionId]" options={{ title: 'Detail Sesi' }} />
          <Stack.Screen name="asprak/rekap/[sessionId]" options={{ title: 'Rekap Presensi' }} />
          <Stack.Screen name="asprak/praktikum" options={{ title: 'Kelola Data Praktikum' }} />
          <Stack.Screen name="asprak/izin" options={{ title: 'Daftar Izin Praktikan' }} />
          <Stack.Screen name="aslab/index" options={{ title: 'Beranda Aslab', headerShown: false }} />
          <Stack.Screen name="aslab/dashboard" options={{ title: 'Dashboard Aslab' }} />
          <Stack.Screen name="aslab/laboratorium" options={{ title: 'Kelola Laboratorium' }} />
          <Stack.Screen name="praktikan/index" options={{ headerShown: false }} />
          <Stack.Screen name="praktikan/jadwal" options={{ title: 'Jadwal Praktikum' }} />
          <Stack.Screen name="praktikan/[sessionId]" options={{ title: 'Detail Sesi' }} />
          <Stack.Screen name="praktikan/presensi/[sessionId]" options={{ title: 'Presensi Lokasi' }} />
          <Stack.Screen name="praktikan/riwayat" options={{ title: 'Riwayat Presensi' }} />
          <Stack.Screen name="praktikan/izin" options={{ title: 'Pengajuan Izin' }} />
          <Stack.Screen name="praktikan/tagihan" options={{ title: 'Tagihan Denda' }} />
          <Stack.Screen name="praktikan/pembayaran/[invoiceId]" options={{ title: 'Pembayaran Denda' }} />
          <Stack.Screen name="praktikan/pembayaran-riwayat" options={{ title: 'Riwayat Pembayaran' }} />
          <Stack.Screen name="maps/index" options={{ title: 'Peta Laboratorium' }} />
        </Stack>
      </View>
      <AppBottomNav />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <LaboratoryManagementProvider>
            <BillingProvider>
              <AttendanceProvider>
                <PermissionProvider>
                  <NotificationProvider>
                    <RouteGuard />
                    <ThemedAppShell />
                  </NotificationProvider>
                </PermissionProvider>
              </AttendanceProvider>
            </BillingProvider>
          </LaboratoryManagementProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  stackWrap: {
    flex: 1,
  },
});
