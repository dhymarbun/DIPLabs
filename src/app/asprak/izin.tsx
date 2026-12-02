import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useAttendance } from '../../context/AttendanceContext';
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { ConfirmActionModal } from '../../components/asprak/ConfirmActionModal';
import { PermissionStatus } from '../../types/attendance';
import {
  getGroupedCardRadius,
  pressedFeedback,
  radius,
  ThemeColors,
} from '../../theme/tokens';

type FilterStatus = 'all' | PermissionStatus;

const STATUS_LABELS: Record<PermissionStatus, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
};

export default function AsistenPermissionReviewScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { authUser } = useAuth();
  const { sessions } = useAttendance();
  const {
    allPermissions,
    permissionsLoading,
    permissionsError,
    reviewPermission,
  } = usePermissions();

  const [filter, setFilter] = useState<FilterStatus>('all');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const handlePullRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  };
  const [pendingDecision, setPendingDecision] = useState<{
    id: string;
    studentName: string;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const filteredRequests = useMemo(() => {
    if (filter === 'all') return allPermissions;
    return allPermissions.filter((r) => r.status === filter);
  }, [allPermissions, filter]);

  const handleDecision = async (
    requestId: string,
    decision: 'approved' | 'rejected'
  ) => {
    setProcessingId(requestId);
    setFeedback(null);
    try {
      await reviewPermission(requestId, decision, notesById[requestId]);
      setFeedback({
        message:
          decision === 'approved'
            ? 'Pengajuan izin disetujui. Status kehadiran praktikan otomatis tercatat sebagai Izin (bebas denda).'
            : 'Pengajuan izin ditolak.',
        isError: false,
      });
    } catch (err) {
      setFeedback({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan keputusan izin ke Firestore.',
        isError: true,
      });
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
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
          <Text style={styles.pageTitle}>Daftar Izin Praktikan</Text>

          {/* Filter Status */}
          <View style={styles.filterTrack}>
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'pending', label: 'Menunggu' },
                { key: 'approved', label: 'Disetujui' },
                { key: 'rejected', label: 'Ditolak' },
              ] as { key: FilterStatus; label: string }[]
            ).map((item) => {
              const active = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  style={({ pressed }) => [
                    styles.filterSegment,
                    active && {
                      backgroundColor: isDark
                        ? colors.yellowSoft
                        : colors.yellow,
                    },
                    pressed && pressedFeedback,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.filterChipText,
                      active && {
                        color: isDark
                          ? colors.yellowSoftInk
                          : colors.yellowInk,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {permissionsError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{permissionsError}</Text>
            </View>
          ) : null}

          {feedback ? (
            <View
              style={[
                styles.feedbackBox,
                feedback.isError && styles.errorBox,
              ]}
            >
              <Text
                style={[
                  styles.feedbackText,
                  feedback.isError && styles.errorText,
                ]}
              >
                {feedback.message}
              </Text>
            </View>
          ) : null}

          {permissionsLoading ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="small" color={colors.yellow} />
              <Text style={[styles.emptyText, { marginTop: 8 }]}>
                Memuat daftar pengajuan izin...
              </Text>
            </View>
          ) : filteredRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Belum ada pengajuan izin</Text>
              <Text style={styles.emptyText}>
                Pengajuan izin dari praktikan akan tampil di sini secara
                real-time.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {filteredRequests.map((req, index) => {
                const session = sessions.find((s) => s.id === req.sessionId);
                const isBusy = processingId === req.id;

                return (
                  <View
                    key={req.id}
                    style={[
                      styles.card,
                      getGroupedCardRadius(index, filteredRequests.length),
                    ]}
                  >
                    <View style={styles.topRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.studentName}>
                          {req.studentName}
                        </Text>
                        <Text style={styles.sessionSub}>
                          {session
                            ? `${session.practicalName} (${session.className})`
                            : `Sesi ID: ${req.sessionId}`}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          req.status === 'approved'
                            ? styles.statusApproved
                            : req.status === 'rejected'
                            ? styles.statusRejected
                            : styles.statusPending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            req.status === 'approved'
                              ? styles.statusTextApproved
                              : req.status === 'rejected'
                              ? styles.statusTextRejected
                              : styles.statusTextPending,
                          ]}
                        >
                          {STATUS_LABELS[req.status]}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.reasonBox}>
                      <Text style={styles.reasonLabel}>Alasan Izin:</Text>
                      <Text style={styles.reasonText}>{req.reason}</Text>
                    </View>

                    {/* Informasi Pendukung Klasifikasi AI */}
                    <View style={styles.aiBox}>
                      <Text style={styles.aiLabel}>
                        Klasifikasi AI (Informasi Pendukung):
                      </Text>
                      <Text style={styles.aiValue}>
                        Kategori: {req.aiCategory ?? 'tidak_diketahui'}
                        {typeof req.aiConfidence === 'number'
                          ? ` (${Math.round(req.aiConfidence * 100)}%)`
                          : ''}
                      </Text>
                    </View>

                    {req.status === 'pending' ? (
                      <View style={styles.reviewSection}>
                        <TextInput
                          value={notesById[req.id] ?? ''}
                          onChangeText={(val) =>
                            setNotesById((prev) => ({ ...prev, [req.id]: val }))
                          }
                          placeholder="Catatan asisten (opsional)"
                          placeholderTextColor="#94A3B8"
                          style={styles.noteInput}
                        />
                        <View style={styles.decisionRow}>
                          <Pressable
                            disabled={isBusy}
                            onPress={() =>
                              setPendingDecision({
                                id: req.id,
                                studentName: req.studentName,
                                decision: 'approved',
                              })
                            }
                            style={({ pressed }) => [
                              styles.decisionBtn,
                              styles.approveBtn,
                              pressed && pressedFeedback,
                            ]}
                          >
                            <Text style={styles.decisionBtnText}>Setujui</Text>
                          </Pressable>
                          <Pressable
                            disabled={isBusy}
                            onPress={() =>
                              setPendingDecision({
                                id: req.id,
                                studentName: req.studentName,
                                decision: 'rejected',
                              })
                            }
                            style={({ pressed }) => [
                              styles.decisionBtn,
                              styles.rejectBtn,
                              pressed && pressedFeedback,
                            ]}
                          >
                            <Text style={styles.decisionBtnText}>Tolak</Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <View style={styles.reviewedMeta}>
                        <Text style={styles.reviewedMetaText}>
                          Diputuskan oleh {req.reviewedBy ?? 'Asisten'}
                          {req.reviewerNote
                            ? ` • Catatan: "${req.reviewerNote}"`
                            : ''}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <ConfirmActionModal
        visible={pendingDecision !== null}
        title={
          pendingDecision?.decision === 'approved'
            ? 'Setujui Pengajuan Izin?'
            : 'Tolak Pengajuan Izin?'
        }
        subject={pendingDecision?.studentName}
        description={
          pendingDecision?.decision === 'approved'
            ? 'Keputusan ini akan dilihat oleh praktikan.'
            : 'Tambahkan catatan agar praktikan memahami alasannya.'
        }
        confirmLabel={
          pendingDecision?.decision === 'approved' ? 'Setujui' : 'Tolak'
        }
        confirmTone={
          pendingDecision?.decision === 'approved' ? 'success' : 'danger'
        }
        onCancel={() => setPendingDecision(null)}
        onConfirm={() => {
          if (!pendingDecision) return;
          const target = pendingDecision;
          setPendingDecision(null);
          void handleDecision(target.id, target.decision);
        }}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 16 },
  pageTitle: { fontSize: 24, fontWeight: '700', color: colors.ink },
  pageSubtitle: { fontSize: 13, color: colors.muted, marginTop: 3 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  guardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  primaryBtn: { backgroundColor: colors.yellow, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 999 },
  primaryBtnText: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  filterTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 4,
    gap: 2,
  },
  filterSegment: {
    flexGrow: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  errorBox: { backgroundColor: colors.rose, borderColor: colors.rose, borderWidth: 1, borderRadius: 14, padding: 12 },
  errorText: { color: colors.ink, fontSize: 12 },
  feedbackBox: { backgroundColor: colors.success, borderColor: colors.success, borderWidth: 1, borderRadius: 14, padding: 12 },
  feedbackText: { color: colors.successInk, fontSize: 13, fontWeight: '600' },
  emptyCard: { backgroundColor: colors.card, borderRadius: 22, padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  emptyText: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  list: { gap: 2 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  studentName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sessionSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusPending: { backgroundColor: colors.yellowSoft },
  statusApproved: { backgroundColor: colors.success },
  statusRejected: { backgroundColor: colors.rose },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  statusTextPending: { color: colors.ink },
  statusTextApproved: { color: colors.successInk },
  statusTextRejected: { color: colors.danger },
  reasonBox: { backgroundColor: colors.canvas, borderRadius: 14, padding: 10 },
  reasonLabel: { fontSize: 11, fontWeight: '600', color: colors.muted, marginBottom: 2 },
  reasonText: { fontSize: 13, color: colors.ink, lineHeight: 19 },
  aiBox: { backgroundColor: colors.lavender, borderRadius: 14, padding: 10 },
  aiLabel: { fontSize: 11, fontWeight: '600', color: colors.ink },
  aiValue: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 2 },
  reviewSection: { gap: 8, marginTop: 2 },
  noteInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: colors.ink, backgroundColor: colors.canvas },
  decisionRow: { flexDirection: 'row', gap: 10 },
  decisionBtn: { flex: 1, paddingVertical: 12, borderRadius: 999, alignItems: 'center' },
  approveBtn: { backgroundColor: colors.successInk },
  rejectBtn: { backgroundColor: colors.danger },
  decisionBtnText: { color: colors.card, fontSize: 13, fontWeight: '700' },
  reviewedMeta: { borderTopWidth: 1, borderColor: colors.canvas, paddingTop: 8 },
  reviewedMetaText: { fontSize: 12, color: colors.muted },
});
