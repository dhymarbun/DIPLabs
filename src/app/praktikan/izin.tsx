import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useAttendance } from '../../context/AttendanceContext';
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { PillTone, StatusPill } from '../../components/shared/StatusPill';
import { getGroupedCardRadius, radius } from '../../theme/tokens';

const STATUS_META: Record<
  'pending' | 'approved' | 'rejected',
  { label: string; tone: PillTone }
> = {
  pending: { label: 'Menunggu Keputusan', tone: 'warning' },
  approved: { label: 'Disetujui', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'danger' },
};

export default function PraktikanPermissionHistoryScreen() {
  const router = useRouter();
  const { authUser } = useAuth();
  const { sessions } = useAttendance();
  const { myPermissions, permissionsLoading, permissionsError } =
    usePermissions();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  };

  const sessionNames = useMemo(
    () =>
      new Map(sessions.map((session) => [session.id, session.practicalName])),
    [sessions]
  );

  if (!authUser || authUser.role !== 'praktikan') {
    return (
      <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
        <View style={styles.guardWrap}>
          <StateView
            kind="unauthorized"
            title="Masuk sebagai praktikan"
            message="Login terlebih dahulu untuk melihat pengajuan izin."
            actionLabel="Masuk"
            onAction={() => router.replace('/auth/login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullRefresh}
            colors={[colors.yellow]}
            progressBackgroundColor={colors.card}
            tintColor={colors.yellow}
          />
        }
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.flexOne}>
              <Text style={[styles.title, { color: colors.ink }]}>
                Riwayat Pengajuan Izin
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/praktikan/jadwal')}
              style={[styles.secondaryButton, { backgroundColor: colors.yellow }]}
            >
              <Text
                style={[styles.secondaryButtonText, { color: colors.yellowInk }]}
              >
                Ajukan
              </Text>
            </Pressable>
          </View>

          {permissionsLoading ? (
            <StateView
              kind="loading"
              title="Memuat pengajuan izin..."
              message="Mengambil data pengajuan izin Anda."
            />
          ) : permissionsError ? (
            <StateView
              kind="error"
              title="Pengajuan tidak dapat dimuat"
              message={permissionsError}
            />
          ) : myPermissions.length === 0 ? (
            <StateView
              kind="empty"
              title="Belum ada pengajuan izin"
              message="Ajukan izin dari halaman detail sesi yang sedang dibuka."
              actionLabel="Lihat Jadwal"
              onAction={() => router.push('/praktikan/jadwal')}
            />
          ) : (
            <View style={styles.list}>
              {myPermissions.map((permission, index) => {
                const meta = STATUS_META[permission.status];
                return (
                  <View
                    key={permission.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                      getGroupedCardRadius(index, myPermissions.length),
                    ]}
                  >
                    <View style={styles.row}>
                      <Text
                        style={[styles.sessionName, { color: colors.ink }]}
                      >
                        {sessionNames.get(permission.sessionId) ??
                          permission.sessionId}
                      </Text>
                      <StatusPill label={meta.label} tone={meta.tone} />
                    </View>
                    <Text style={[styles.reason, { color: colors.ink }]}>
                      {permission.reason}
                    </Text>
                    <View
                      style={[
                        styles.aiChip,
                        { backgroundColor: colors.lavender },
                      ]}
                    >
                      <Text
                        style={[styles.aiText, { color: colors.lavenderInk }]}
                      >
                        Klasifikasi AI: {permission.aiCategory ?? 'tidak diketahui'}
                        {permission.aiConfidence !== undefined
                          ? ` (${Math.round(permission.aiConfidence * 100)}%)`
                          : ''}
                      </Text>
                    </View>
                    {permission.reviewerNote ? (
                      <Text style={[styles.note, { color: colors.muted }]}>
                        Catatan asprak: {permission.reviewerNote}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  guardWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  content: { padding: 20, paddingBottom: 28, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  flexOne: { flex: 1 },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 13, lineHeight: 19, marginTop: 3 },
  secondaryButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  secondaryButtonText: { fontSize: 12, fontWeight: '700' },
  list: { gap: 1 },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  sessionName: { flex: 1, fontWeight: '700', fontSize: 15 },
  reason: { fontSize: 13, lineHeight: 19 },
  aiChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  aiText: { fontSize: 11, fontWeight: '600' },
  note: { fontSize: 12, fontStyle: 'italic' },
});
