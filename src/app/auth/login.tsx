import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { useTheme } from '../../context/ThemeContext';
import { ThemeToggleButton } from '../../components/shared/ThemeToggleButton';
import { isFirebaseConfigured } from '../../firebase/config';
import { normalizeRole } from '../../services/sprint4/role';
import { radius, triggerErrorVibrate } from '../../theme/tokens';

export default function LoginScreen() {
  const router = useRouter();
  const { authUser, authLoading, login } = useAuth();
  const { colors } = useTheme();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && authUser) {
      const role = normalizeRole(authUser.role);
      if (role === 'aslab') router.replace('/aslab');
      else if (role === 'asprak') router.replace('/asprak');
      else router.replace('/praktikan');
    }
  }, [authUser, authLoading, router]);

  const handleLogin = async () => {
    if (!email.trim()) {
      triggerErrorVibrate();
      setErrorMessage('Masukkan alamat email terlebih dahulu.');
      return;
    }
    if (!password) {
      triggerErrorVibrate();
      setErrorMessage('Masukkan password terlebih dahulu.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      triggerErrorVibrate();
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal masuk ke akun.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.canvas }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.topUtilityRow}>
            <ThemeToggleButton compact />
          </View>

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

          {!isFirebaseConfigured ? (
            <View
              style={[
                styles.configWarning,
                {
                  backgroundColor: colors.warningBg,
                  borderColor: colors.yellow,
                },
              ]}
            >
              <Text style={[styles.configWarningTitle, { color: colors.warningInk }]}>
                Konfigurasi Firebase Belum Diisi
              </Text>
              <Text style={[styles.configWarningText, { color: colors.warningInk }]}>
                Salin file .env.example menjadi .env lalu isi variabel
                EXPO_PUBLIC_FIREBASE_* dari Firebase Console.
              </Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>
              Selamat Datang Kembali
            </Text>
            <Text style={[styles.intro, { color: colors.muted }]}>
              Masuk untuk mengelola praktikum dan presensi Anda.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.ink }]}>
                Email Mahasiswa<Text style={{ color: colors.danger }}> *</Text>
              </Text>
              <TextInput
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  if (errorMessage) setErrorMessage(null);
                }}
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
                  onChangeText={(val) => {
                    setPassword(val);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Masukkan kata sandi"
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
              onPress={handleLogin}
              disabled={submitting}
              style={({ pressed }) => [
                styles.loginBtn,
                { backgroundColor: colors.yellow },
                submitting && styles.btnDisabled,
                pressed && !submitting && styles.pressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.yellowInk} size="small" />
              ) : (
                <Text style={[styles.loginBtnText, { color: colors.yellowInk }]}>
                  Masuk
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => router.push('/auth/register')}
              disabled={submitting}
              style={({ pressed }) => [
                styles.registerButton,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
                pressed && !submitting && styles.pressed,
              ]}
            >
              <Text style={[styles.registerLink, { color: colors.ink }]}>
                Belum punya akun? Daftar
              </Text>
            </Pressable>

            <Text style={[styles.caption, { color: colors.muted }]}>
              Sistem Manajemen Praktikum Laboratorium
            </Text>
          </View>
        </View>
      </ScrollView>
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
    paddingVertical: 18,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 420,
    gap: 20,
  },
  topUtilityRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  brandPanel: {
    height: 184,
    borderRadius: radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 78,
    height: 66,
    marginBottom: 10,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  configWarning: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 14,
  },
  configWarningTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  configWarningText: {
    fontSize: 12,
    lineHeight: 17,
  },
  form: {
    gap: 0,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 8,
  },
  intro: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 52,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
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
  errorBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  loginBtn: {
    minHeight: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  loginBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  registerButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  registerLink: {
    fontSize: 15,
    fontWeight: '600',
  },
  caption: {
    fontSize: 11,
    marginTop: 18,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.975 }],
  },
});
