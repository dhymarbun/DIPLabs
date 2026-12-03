import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  Platform,
  Pressable,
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
import { useLaboratoryManagement } from '../../context/LaboratoryManagementContext';
import { isAslab } from '../../services/sprint4/role';
import { requestLocation } from '../../services/location';
import { BulkImportModal } from '../../components/aslab/BulkImportModal';
import { ConfirmActionModal } from '../../components/asprak/ConfirmActionModal';
import { StateView } from '../../components/shared/StateView';
import { StatusPill } from '../../components/shared/StatusPill';
import { useTheme } from '../../context/ThemeContext';
import type { BulkImportType, Laboratory, LaboratoryAssignment } from '../../types/sprint4';
import {
  formatRupiah,
  pressedFeedback,
  radius,
  ThemeColors,
  triggerErrorVibrate,
} from '../../theme/tokens';

type TabKey = 'labs' | 'praktikan' | 'asprak';

export default function AslabLaboratoryManagementScreen() {
  const router = useRouter();
  const { colors, isDark, setBottomNavHidden } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const { authUser } = useAuth();
  const { students } = useAttendance();
  const {
    laboratories,
    assignments,
    bulkJobs,
    loading,
    error,
    refresh,
    addLaboratory,
    updateLaboratory,
    deleteLaboratory,
    assignPraktikan,
    assignAsprak,
    moveAssignment,
  } = useLaboratoryManagement();

  const [activeTab, setActiveTab] = useState<TabKey>('labs');
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (feedback?.isError) {
      triggerErrorVibrate();
    }
  }, [feedback]);

  // Lab CRUD focused full-screen form
  const [labModalVisible, setLabModalVisible] = useState<boolean>(false);

  useEffect(() => {
    setBottomNavHidden(labModalVisible);
    return () => setBottomNavHidden(false);
  }, [labModalVisible, setBottomNavHidden]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !labModalVisible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setLabModalVisible(false);
      setFeedback(null);
      return true;
    });
    return () => sub.remove();
  }, [labModalVisible]);
  const [editingLabId, setEditingLabId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [courseId, setCourseId] = useState('');
  const [courseName, setCourseName] = useState('');
  const [room, setRoom] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState('50');
  const [lateGraceMinutes, setLateGraceMinutes] = useState('15');
  const [lateFeeAmount, setLateFeeAmount] = useState('25000');
  const [locating, setLocating] = useState(false);

  // Assignment forms
  const [selectedLabId, setSelectedLabId] = useState<string>('');
  const [assignUserId, setAssignUserId] = useState<string>('');
  const [assignUserName, setAssignUserName] = useState<string>('');

  // Move assignment modal
  const [movingAssignment, setMovingAssignment] = useState<LaboratoryAssignment | null>(null);

  // Bulk import modal
  const [bulkModalType, setBulkModalType] = useState<BulkImportType | null>(null);
  const [pendingDeleteLabId, setPendingDeleteLabId] = useState<string | null>(null);

  const activeLabId = selectedLabId || laboratories[0]?.id || '';
  const activeLab = laboratories.find((l) => l.id === activeLabId);

  const praktikanAssignments = useMemo(
    () => assignments.filter((a) => a.role === 'praktikan' && a.status !== 'rejected'),
    [assignments]
  );
  const asprakAssignments = useMemo(
    () => assignments.filter((a) => a.role === 'asprak' && a.status !== 'rejected'),
    [assignments]
  );

  const labNameMap = useMemo(
    () => new Map(laboratories.map((l) => [l.id, l.name])),
    [laboratories]
  );

  const handleUseCurrentGps = async () => {
    setLocating(true);
    try {
      const coords = await requestLocation();
      setLatitude(coords.latitude.toFixed(6));
      setLongitude(coords.longitude.toFixed(6));
      setFeedback({ text: 'Koordinat berhasil diambil dari GPS perangkat.' });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal mengambil lokasi GPS.',
        isError: true,
      });
    } finally {
      setLocating(false);
    }
  };

  const openLabForm = (lab?: Laboratory) => {
    setEditingLabId(lab?.id ?? null);
    setName(lab?.name ?? '');
    setCourseId(lab?.courseId ?? '');
    setCourseName(lab?.courseName ?? '');
    setRoom(lab?.room ?? '');
    setLocation(lab?.location ?? '');
    setLatitude(lab ? String(lab.latitude) : '');
    setLongitude(lab ? String(lab.longitude) : '');
    setRadiusMeters(lab ? String(lab.radiusMeters) : '50');
    setLateGraceMinutes(lab ? String(lab.lateGraceMinutes) : '15');
    setLateFeeAmount(lab ? String(lab.lateFeeAmount) : '25000');
    setLabModalVisible(true);
  };

  const handleSaveLab = async () => {
    if (!authUser) return;
    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        name: name.trim(),
        courseId: courseId.trim(),
        courseName: courseName.trim(),
        room: room.trim() || undefined,
        location: location.trim() || undefined,
        latitude: Number(latitude),
        longitude: Number(longitude),
        radiusMeters: Number(radiusMeters),
        lateGraceMinutes: Number(lateGraceMinutes),
        lateFeeAmount: Number(lateFeeAmount),
        managedByAslabIds: [authUser.uid],
        asprakIds: [],
        participantIds: [],
      };
      if (editingLabId) {
        const existing = laboratories.find((l) => l.id === editingLabId);
        await updateLaboratory(editingLabId, {
          ...payload,
          managedByAslabIds: existing?.managedByAslabIds?.length
            ? existing.managedByAslabIds
            : [authUser.uid],
          asprakIds: existing?.asprakIds ?? [],
          participantIds: existing?.participantIds ?? [],
        });
        setFeedback({ text: 'Laboratorium berhasil diperbarui.' });
      } else {
        await addLaboratory(payload);
        setFeedback({ text: 'Laboratorium baru berhasil ditambahkan.' });
      }
      setLabModalVisible(false);
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan laboratorium.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLab = async (labId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteLaboratory(labId);
      setFeedback({ text: 'Laboratorium berhasil dihapus.' });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menghapus laboratorium.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSingleAssign = async (role: 'praktikan' | 'asprak') => {
    if (!activeLabId) {
      setFeedback({ text: 'Pilih laboratorium terlebih dahulu.', isError: true });
      return;
    }
    if (!assignUserId.trim()) {
      setFeedback({ text: 'UID pengguna wajib diisi.', isError: true });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const targetUser = {
        userId: assignUserId.trim(),
        userName: assignUserName.trim() || undefined,
      };
      if (role === 'praktikan') {
        await assignPraktikan(activeLabId, targetUser);
        setFeedback({ text: 'Praktikan berhasil didistribusikan ke laboratorium.' });
      } else {
        await assignAsprak(activeLabId, targetUser);
        setFeedback({ text: 'Asprak berhasil didistribusikan ke laboratorium.' });
      }
      setAssignUserId('');
      setAssignUserName('');
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal mendistribusikan pengguna.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (targetLabId: string) => {
    if (!movingAssignment) return;
    setBusy(true);
    setFeedback(null);
    try {
      await moveAssignment(movingAssignment.id, targetLabId);
      setFeedback({
        text: `Berhasil memindahkan ${movingAssignment.role} ke ${labNameMap.get(targetLabId) ?? targetLabId} tanpa mengubah jadwal praktikum.`,
      });
      setMovingAssignment(null);
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal memindahkan assignment.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  if (!authUser || !isAslab(authUser.role)) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.centered}>
          <StateView
            kind="unauthorized"
            title="Akses Khusus Aslab"
            message="Pengelolaan laboratorium, distribusi, dan bulk insert hanya tersedia untuk Aslab."
            actionLabel="Kembali"
            onAction={() => router.replace('/auth/login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {labModalVisible ? (
            <>
              <View style={styles.formHeaderRow}>
                <Pressable
                  onPress={() => {
                    setLabModalVisible(false);
                    setFeedback(null);
                  }}
                  style={({ pressed }) => [
                    styles.formBackBtn,
                    pressed && pressedFeedback,
                  ]}
                  accessibilityLabel="Kembali"
                >
                  <Text style={styles.formBackChevron}>‹</Text>
                </Pressable>
                <Text style={styles.formPageTitle}>
                  {editingLabId ? 'Ubah Laboratorium' : 'Tambah Laboratorium'}
                </Text>
              </View>

              {feedback ? (
                <View style={[styles.feedbackBox, feedback.isError && styles.feedbackError]}>
                  <Text style={[styles.feedbackText, feedback.isError && styles.feedbackErrorText]}>
                    {feedback.text}
                  </Text>
                </View>
              ) : null}

              <View style={styles.card}>
                <Text style={styles.label}>Nama Laboratorium *</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Laboratorium Dasar 2"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
                <Text style={styles.label}>ID Mata Kuliah *</Text>
                <TextInput
                  value={courseId}
                  onChangeText={setCourseId}
                  placeholder="IF-201"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
                <Text style={styles.label}>Nama Mata Kuliah *</Text>
                <TextInput
                  value={courseName}
                  onChangeText={setCourseName}
                  placeholder="Praktikum Algoritma"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
                <Text style={styles.label}>Ruangan</Text>
                <TextInput
                  value={room}
                  onChangeText={setRoom}
                  placeholder="Lab Dasar 2"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
                <Text style={styles.label}>Lokasi / Gedung</Text>
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  placeholder="Gedung A Lantai 2"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />

                <Pressable
                  disabled={locating}
                  onPress={handleUseCurrentGps}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { marginBottom: 10 },
                    pressed && pressedFeedback,
                  ]}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color={colors.ink} />
                  ) : (
                    <Text style={styles.secondaryText}>📍 Gunakan Lokasi HP Saat Ini</Text>
                  )}
                </Pressable>

                <View style={styles.actionRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Latitude *</Text>
                    <TextInput
                      value={latitude}
                      onChangeText={setLatitude}
                      keyboardType="numbers-and-punctuation"
                      placeholder="-6.9731"
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Longitude *</Text>
                    <TextInput
                      value={longitude}
                      onChangeText={setLongitude}
                      keyboardType="numbers-and-punctuation"
                      placeholder="107.6302"
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.actionRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Radius (m) *</Text>
                    <TextInput
                      value={radiusMeters}
                      onChangeText={setRadiusMeters}
                      keyboardType="numeric"
                      placeholder="50"
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Grace Period (mnt) *</Text>
                    <TextInput
                      value={lateGraceMinutes}
                      onChangeText={setLateGraceMinutes}
                      keyboardType="numeric"
                      placeholder="15"
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                  </View>
                </View>

                <Text style={styles.label}>Nominal Denda Keterlambatan (IDR) *</Text>
                <TextInput
                  value={lateFeeAmount}
                  onChangeText={setLateFeeAmount}
                  keyboardType="numeric"
                  placeholder="25000"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />

                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => {
                      setLabModalVisible(false);
                      setFeedback(null);
                    }}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text style={styles.secondaryText}>Batal</Text>
                  </Pressable>
                  <Pressable
                    disabled={busy}
                    onPress={handleSaveLab}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      pressed && pressedFeedback,
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={colors.yellowInk} />
                    ) : (
                      <Text style={styles.primaryText}>Simpan</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </>
          ) : (
            <>
          <Text style={styles.pageTitle}>Kelola Laboratorium</Text>
          <View style={styles.tabsRow}>
            {(
              [
                { key: 'labs', label: `Lab (${laboratories.length})` },
                { key: 'praktikan', label: `Praktikan (${praktikanAssignments.length})` },
                { key: 'asprak', label: `Asprak (${asprakAssignments.length})` },
              ] as { key: TabKey; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    setActiveTab(tab.key);
                    setFeedback(null);
                  }}
                  style={({ pressed }) => [
                    styles.tabBtn,
                    active && styles.tabBtnActive,
                    pressed && pressedFeedback,
                  ]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {feedback ? (
            <View style={[styles.feedbackBox, feedback.isError && styles.feedbackError]}>
              <Text style={[styles.feedbackText, feedback.isError && styles.feedbackErrorText]}>
                {feedback.text}
              </Text>
            </View>
          ) : null}

          {loading ? (
            <StateView kind="loading" message="Memuat data manajemen laboratorium..." />
          ) : error ? (
            <StateView
              kind="error"
              title="Gagal memuat data"
              message={error}
              actionLabel="Coba Lagi"
              onAction={refresh}
            />
          ) : null}

          {activeTab === 'labs' ? (
            <>
              <View style={styles.card}>
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => openLabForm()}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text style={styles.primaryText}>+ Tambah Lab</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setBulkModalType('laboratory')}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text style={styles.secondaryText}>Bulk Insert Lab</Text>
                  </Pressable>
                </View>
              </View>

              {laboratories.length === 0 ? (
                <StateView
                  kind="empty"
                  title="Belum ada laboratorium"
                  message="Tambahkan laboratorium secara single atau bulk insert berdasarkan mata kuliah."
                />
              ) : (
                laboratories.map((lab) => (
                  <View key={lab.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{lab.name}</Text>
                        {lab.courseId || lab.courseName ? (
                          <Text style={styles.itemSub}>
                            {[lab.courseId, lab.courseName]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <StatusPill label={`Radius ${lab.radiusMeters} m`} tone="neutral" />
                    </View>
                    <Text style={styles.itemSub}>
                      Lokasi: {lab.room ?? '-'} {lab.location ? `(${lab.location})` : ''}
                    </Text>
                    <Text style={styles.itemSub}>
                      Koordinat: {lab.latitude}, {lab.longitude}
                    </Text>
                    <Text style={styles.itemSub}>
                      Grace Period: {lab.lateGraceMinutes} menit · Denda:{' '}
                      {formatRupiah(lab.lateFeeAmount)}
                    </Text>
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => openLabForm(lab)}
                        style={({ pressed }) => [
                          styles.editBadge,
                          pressed && pressedFeedback,
                        ]}
                      >
                        <Text style={styles.badgeText}>Ubah</Text>
                      </Pressable>
                      <Pressable
                        disabled={busy}
                        onPress={() => setPendingDeleteLabId(lab.id)}
                        style={({ pressed }) => [
                          styles.deleteBadge,
                          pressed && pressedFeedback,
                        ]}
                      >
                        <Text style={styles.deleteBadgeText}>Hapus</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </>
          ) : null}

          {activeTab === 'praktikan' || activeTab === 'asprak' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {activeTab === 'praktikan'
                    ? 'Distribusi Praktikan ke Laboratorium'
                    : 'Distribusi Asprak ke Laboratorium'}
                </Text>

                <Text style={styles.label}>Pilih Laboratorium Tujuan</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {laboratories.map((lab) => {
                    const selected = lab.id === activeLabId;
                    return (
                      <Pressable
                        key={lab.id}
                        onPress={() => setSelectedLabId(lab.id)}
                        style={({ pressed }) => [
                          styles.chip,
                          selected && styles.chipActive,
                          pressed && pressedFeedback,
                        ]}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                          {lab.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {activeTab === 'praktikan' && students.length > 0 ? (
                  <>
                    <Text style={styles.label}>Pilih cepat praktikan terdaftar:</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                    >
                      {students.slice(0, 10).map((std) => (
                        <Pressable
                          key={std.id}
                          onPress={() => {
                            setAssignUserId(std.id);
                            setAssignUserName(std.name);
                          }}
                          style={({ pressed }) => [
                            styles.chip,
                            pressed && pressedFeedback,
                          ]}
                        >
                          <Text style={styles.chipText}>
                            {std.name} ({std.nim ?? std.id.slice(0, 6)})
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </>
                ) : null}

                <Text style={styles.label}>
                  UID {activeTab === 'praktikan' ? 'Praktikan' : 'Asprak'} *
                </Text>
                <TextInput
                  value={assignUserId}
                  onChangeText={setAssignUserId}
                  placeholder="Masukkan UID akun pengguna"
                  autoCapitalize="none"
                  style={styles.input}
                />

                <Text style={styles.label}>Nama (Opsional)</Text>
                <TextInput
                  value={assignUserName}
                  onChangeText={setAssignUserName}
                  placeholder="Nama lengkap"
                  style={styles.input}
                />

                <View style={styles.actionRow}>
                  <Pressable
                    disabled={busy || !activeLabId}
                    onPress={() => handleSingleAssign(activeTab)}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      (!activeLabId || busy) && styles.disabled,
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text style={styles.primaryText}>
                      + Assign {activeTab === 'praktikan' ? 'Praktikan' : 'Asprak'}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={!activeLabId}
                    onPress={() => setBulkModalType(activeTab)}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      !activeLabId && styles.disabled,
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text style={styles.secondaryText}>
                      Bulk Insert {activeTab === 'praktikan' ? 'Praktikan' : 'Asprak'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  Daftar {activeTab === 'praktikan' ? 'Praktikan' : 'Asprak'} Terdistribusi
                </Text>
                {(activeTab === 'praktikan' ? praktikanAssignments : asprakAssignments)
                  .length === 0 ? (
                  <Text style={styles.itemSub}>Belum ada assignment untuk peran ini.</Text>
                ) : (
                  (activeTab === 'praktikan'
                    ? praktikanAssignments
                    : asprakAssignments
                  ).map((item) => (
                    <View key={item.id} style={styles.assignmentRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{item.userId}</Text>
                        <Text style={styles.itemSub}>
                          Lab: {labNameMap.get(item.laboratoryId) ?? item.laboratoryId} · Sumber:{' '}
                          {item.source}
                        </Text>
                      </View>
                      <Pressable
                        disabled={laboratories.length < 2 || busy}
                        onPress={() => setMovingAssignment(item)}
                        style={({ pressed }) => [
                          styles.editBadge,
                          (laboratories.length < 2 || busy) && styles.disabled,
                          pressed && pressedFeedback,
                        ]}
                      >
                        <Text style={styles.badgeText}>Pindah Lab</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </>
          ) : null}

          {bulkJobs.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Riwayat Bulk Insert ({bulkJobs.length})</Text>
              {bulkJobs.slice(0, 5).map((job) => (
                <View key={job.id} style={styles.assignmentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>Bulk {job.type}</Text>
                    <Text style={styles.itemSub}>
                      Diterima: {job.acceptedRows}/{job.totalRows} · Ditolak: {job.rejectedRows}
                    </Text>
                  </View>
                  <StatusPill
                    label={job.status}
                    tone={job.status === 'committed' ? 'success' : job.status === 'failed' ? 'danger' : 'warning'}
                  />
                </View>
              ))}
            </View>
          ) : null}
            </>
          )}
        </View>
      </ScrollView>

      {/* Move Assignment Modal */}
      <Modal
        visible={movingAssignment !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMovingAssignment(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Pindah Laboratorium</Text>
            <Text style={styles.itemSub}>
              Memindahkan {movingAssignment?.role} ({movingAssignment?.userId}) tanpa mengubah jadwal praktikum.
            </Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {laboratories
                .filter((l) => l.id !== movingAssignment?.laboratoryId)
                .map((lab) => (
                  <Pressable
                    key={lab.id}
                    onPress={() => handleMove(lab.id)}
                    style={({ pressed }) => [
                      styles.moveOption,
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text style={styles.itemTitle}>{lab.name}</Text>
                    <Text style={styles.itemSub}>{lab.courseName}</Text>
                  </Pressable>
                ))}
            </ScrollView>
            <Pressable
              onPress={() => setMovingAssignment(null)}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && pressedFeedback,
              ]}
            >
              <Text style={styles.secondaryText}>Batal</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {bulkModalType ? (
        <BulkImportModal
          visible={bulkModalType !== null}
          type={bulkModalType}
          uploaderId={authUser.uid}
          defaultLaboratoryId={bulkModalType === 'laboratory' ? undefined : activeLabId}
          defaultLaboratoryName={bulkModalType === 'laboratory' ? undefined : activeLab?.name}
          onClose={() => setBulkModalType(null)}
          onCommitted={(res) => {
            setFeedback({
              text: `Bulk insert ${res.type} selesai: ${res.committed} berhasil, ${res.rejected} ditolak.`,
            });
          }}
        />
      ) : null}

      <ConfirmActionModal
        visible={pendingDeleteLabId !== null}
        title="Hapus Laboratorium Ini?"
        description="Lokasi laboratorium tidak lagi tersedia untuk sesi terkait."
        confirmLabel="Hapus"
        confirmTone="danger"
        onCancel={() => setPendingDeleteLabId(null)}
        onConfirm={() => {
          if (!pendingDeleteLabId) return;
          const id = pendingDeleteLabId;
          setPendingDeleteLabId(null);
          void handleDeleteLab(id);
        }}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  scrollContent: { padding: 20, paddingBottom: 40, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, gap: 14 },
  formHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  formBackBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formBackChevron: {
    fontSize: 26,
    lineHeight: 28,
    color: colors.ink,
    marginTop: -2,
    marginLeft: -2,
  },
  formPageTitle: { fontSize: 22, fontWeight: '700', color: colors.ink, flex: 1 },
  pageTitle: { fontSize: 24, fontWeight: '700', color: colors.ink },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    padding: 4,
    gap: 2,
  },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
  tabBtnActive: { backgroundColor: isDark ? colors.yellowSoft : colors.yellow },
  tabText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  tabTextActive: { color: isDark ? colors.yellowSoftInk : colors.yellowInk, fontWeight: '700' },
  feedbackBox: {
    backgroundColor: colors.success,
    borderRadius: radius.md,
    padding: 12,
  },
  feedbackError: { backgroundColor: colors.dangerBg },
  feedbackText: { fontSize: 13, fontWeight: '600', color: colors.successInk },
  feedbackErrorText: { color: colors.dangerInk },
  card: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 18, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  itemSub: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.yellow,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  primaryText: { fontSize: 13, fontWeight: '700', color: colors.yellowInk },
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.sage,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  secondaryText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  editBadge: {
    backgroundColor: colors.yellowSoft,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  deleteBadge: {
    backgroundColor: colors.rose,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  deleteBadgeText: { fontSize: 12, fontWeight: '700', color: colors.dangerInk },
  label: { fontSize: 12, fontWeight: '600', color: colors.muted },
  input: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.ink,
    marginBottom: 8,
  },
  chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  chip: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  chipActive: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  chipTextActive: { color: colors.ink, fontWeight: '700' },
  assignmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.canvas,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(35, 36, 32, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: 20,
    maxHeight: '86%',
    gap: 10,
  },
  moveOption: {
    backgroundColor: colors.canvas,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 8,
  },
  disabled: { opacity: 0.45 },
});
