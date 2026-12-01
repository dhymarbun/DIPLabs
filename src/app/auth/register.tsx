import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { db, isFirebaseConfigured } from '../../firebase/config';
import { PracticumClass, UserRole } from '../../types/attendance';
import { normalizeRole } from '../../services/sprint4/role';
import { radius, triggerErrorVibrate } from '../../theme/tokens';

export default function RegisterScreen() {
  const router = useRouter();
  const { register, authUser, authLoading } = useAuth();
  const { classes: contextClasses } = useAttendance();
  const { colors } = useTheme();

  const [publicClasses, setPublicClasses] = useState<PracticumClass[]>([]);
  const [classesLoading, setClassesLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setClassesLoading(false);
      return;
    }
    setClassesLoading(true);
    const unsub = onSnapshot(
      collection(db, 'classes'),
      (snapshot) => {
        const list = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              name: String(d.name ?? ''),
            };
          })
          .filter((item) => item.name.length > 0)
          .sort((a, b) => a.name.localeCompare(b.name));
        setPublicClasses(list);
        setClassesLoading(false);
      },
      () => {
        setClassesLoading(false);
      }
    );
    return unsub;
  }, []);

  const classes = publicClasses.length > 0 ? publicClasses : contextClasses;

  const [role, setRole] = useState<UserRole>('praktikan');
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [nim, setNim] = useState<string>('');
  const [className, setClassName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [classPickerOpen, setClassPickerOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!authLoading && authUser) {
      const nextRole = normalizeRole(authUser.role);
      if (nextRole === 'aslab') router.replace('/aslab');
      else if (nextRole === 'asprak') router.replace('/asprak');
      else router.replace('/praktikan');
    }
  }, [authLoading, authUser, router]);

  useEffect(() => {
    if (!className) return;
    const stillExists = classes.some((c) => c.name === className);
    if (!stillExists) {
      setClassName('');
      setErrorMessage('Kelas yang dipilih sudah tidak tersedia. Pilih kelas lain.');
    }
  }, [classes, className]);

  const handleRegister = async () => {
    if (!name.trim()) {
      triggerErrorVibrate();
      setErrorMessage('Nama lengkap wajib diisi.');
      return;
    }
    if (!email.trim()) {
      triggerErrorVibrate();
      setErrorMessage('Email wajib diisi.');
      return;
    }
    if (password.length < 6) {
      triggerErrorVibrate();
      setErrorMessage('Password minimal 6 karakter.');
      return;
    }
    if (!className) {
      triggerErrorVibrate();
      setErrorMessage('Kelas harus dipilih dari daftar yang tersedia.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        nim: nim.trim(),
        className,
      });
      const normalizedRole = normalizeRole(role);
      if (normalizedRole === 'aslab') router.replace('/aslab');
      else if (normalizedRole === 'asprak') router.replace('/asprak');
      else router.replace('/praktikan');
    } catch (err) {
      triggerErrorVibrate();
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mendaftarkan akun.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View
            style={[
              styles.brandPanel,
              {
                backgroundColor: colors.brandSurface,
                borderColor: colors.border,
              },
            ]}
          >
            <Image
              source={require('../../../assets/diplabs-logo.png')}
              resizeMode="contain"
              style={styles.logo}
            />
            <Text style={styles.brand}>DIPLabs</Text>
          </View>

          <View style={styles.form}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>
              Buat Akun Praktikan
            </Text>
            <Text style={[styles.intro, { color: colors.muted }]}>
              Daftar menggunakan identitas mahasiswa Anda.
            </Text>

            <Text style={[styles.label, { color: colors.ink }]}>Peran Pengguna</Text>
            <View style={styles.roleRow}>
              <Pressable
                onPress={() => setRole('praktikan')}
                disabled={submitting}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor:
                      role === 'praktikan' ? colors.yellowSoft : colors.card,
                    borderColor:
                      role === 'praktikan' ? colors.yellow : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color:
                        role === 'praktikan'
                          ? colors.yellowSoftInk
                          : colors.muted,
                    },
                  ]}
                >
                  Praktikan
                </Text>
              </Pressable>
              <Text style={[styles.roleHint, { color: colors.muted }]}>
                Akun Asprak & Aslab dibuat oleh administrator.
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.ink }]}>
                Nama Lengkap<Text style={{ color: colors.danger }}> *</Text>
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Nama lengkap Anda"
                placeholderTextColor={colors.muted}
                editable={!submitting}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.card,
                    color: colors.ink,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.ink }]}>
                Email Mahasiswa<Text style={{ color: colors.danger }}> *</Text>
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="nama@mahasiswa.ac.id"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!submitting}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.card,
                    color: colors.ink,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.ink }]}>
                Kata Sandi<Text style={{ color: colors.danger }}> *</Text>
              </Text>
              <View
                style={[
                  styles.passwordRow,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!showPassword}
                  editable={!submitting}
                  style={[styles.passwordInput, { color: colors.ink }]}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  disabled={submitting}
                  hitSlop={8}
                  style={styles.eyeBtn}
                >
                  <Text style={[styles.eyeText, { color: colors.muted }]}>
                    {showPassword ? 'Sembunyi' : 'Lihat'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.rowFields}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.ink }]}>
                  NIM<Text style={{ color: colors.danger }}> *</Text>
                </Text>
                <TextInput
                  value={nim}
                  onChangeText={setNim}
                  placeholder="13523xxx"
                  placeholderTextColor={colors.muted}
                  editable={!submitting}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.card,
                      color: colors.ink,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.ink }]}>
                  Kelas<Text style={{ color: colors.danger }}> *</Text>
                </Text>
                <Pressable
                  onPress={() => setClassPickerOpen(true)}
                  disabled={submitting}
                  style={[
                    styles.classSelect,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.classSelectText,
                      { color: className ? colors.ink : colors.muted },
                    ]}
                  >
                    {className || 'Pilih kelas'}
                  </Text>
                  <Text style={[styles.classSelectAction, { color: colors.yellow }]}>
                    {className ? 'Ganti' : 'Pilih'}
                  </Text>
                </Pressable>
                {!classesLoading && classes.length === 0 ? (
                  <Text style={[styles.classWarning, { color: colors.warningInk }]}>
                    Belum ada kelas. Hubungi asisten.
                  </Text>
                ) : null}
              </View>
            </View>

            {errorMessage ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.dangerBg,
                    borderColor: colors.danger,
                  },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.dangerInk }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={handleRegister}
              disabled={submitting}
              style={({ pressed }) => [
                styles.submitBtn,
                { backgroundColor: colors.yellow },
                submitting && styles.btnDisabled,
                pressed && !submitting && styles.pressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.yellowInk} size="small" />
              ) : (
                <Text style={[styles.submitBtnText, { color: colors.yellowInk }]}>
                  Daftar
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => router.back()}
              disabled={submitting}
              style={[
                styles.loginLink,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.footerLink, { color: colors.ink }]}>
                Sudah punya akun? Masuk
              </Text>
            </Pressable>

            <Text style={[styles.caption, { color: colors.muted }]}>
              Sistem Manajemen Praktikum Laboratorium
            </Text>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={classPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setClassPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.ink }]}>
              Pilih Kelas Praktikum
            </Text>
            <ScrollView style={styles.modalList}>
              {classes.length === 0 ? (
                <Text style={[styles.modalEmpty, { color: colors.muted }]}>
                  Belum ada kelas tersedia.
                </Text>
              ) : (
                classes.map((item) => {
                  const selected = className === item.name;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        setClassName(item.name);
                        setClassPickerOpen(false);
                      }}
                      style={[
                        styles.modalOption,
                        {
                          backgroundColor: selected
                            ? colors.yellowSoft
                            : colors.cardAlt,
                          borderColor: selected ? colors.yellow : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modalOptionText,
                          {
                            color: selected ? colors.yellowSoftInk : colors.ink,
                          },
                        ]}
                      >
                        {item.name}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
            <Pressable
              onPress={() => setClassPickerOpen(false)}
              style={[
                styles.modalCloseBtn,
                { backgroundColor: colors.cardAlt, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.modalCloseText, { color: colors.ink }]}>
                Tutup
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 420,
    gap: 20,
  },
  brandPanel: {
    height: 156,
    borderRadius: radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 68,
    height: 58,
    marginBottom: 8,
  },
  brand: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  form: {
    gap: 0,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 6,
  },
  intro: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  segmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  roleHint: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 14,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 50,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 14,
  },
  eyeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  eyeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  classSelect: {
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  classSelectText: {
    fontSize: 13,
    flex: 1,
  },
  classSelectAction: {
    fontSize: 12,
    fontWeight: '700',
  },
  classWarning: {
    fontSize: 11,
    marginTop: 4,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  submitBtn: {
    minHeight: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  loginLink: {
    marginTop: 12,
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  caption: {
    fontSize: 11,
    marginTop: 16,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalList: {
    maxHeight: 260,
  },
  modalEmpty: {
    fontSize: 13,
    paddingVertical: 12,
    textAlign: 'center',
  },
  modalOption: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  modalOptionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalCloseBtn: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
