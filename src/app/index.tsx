import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { normalizeRole } from '../services/sprint4/role';

export default function AuthGateScreen() {
  const router = useRouter();
  const { authUser, authLoading } = useAuth();
  const { colors, isDark } = useTheme();
  const [showLanding, setShowLanding] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowLanding(false), 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (authLoading || showLanding) return;

    if (!authUser) {
      router.replace('/auth/login');
      return;
    }
    const role = normalizeRole(authUser.role);
    if (role === 'aslab') {
      router.replace('/aslab');
    } else if (role === 'asprak') {
      router.replace('/asprak');
    } else {
      router.replace('/praktikan');
    }
  }, [authUser, authLoading, router, showLanding]);

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.canvas }]}
    >
      {showLanding ? (
        <ImageBackground
          source={require('../../assets/landing-campus.png')}
          style={[styles.landing, { backgroundColor: colors.canvas }]}
          imageStyle={styles.backgroundImage}
          resizeMode="cover"
        >
          <View
            style={[
              styles.overlay,
              {
                backgroundColor: isDark
                  ? 'rgba(13, 15, 20, 0.84)'
                  : 'rgba(242, 241, 237, 0.78)',
              },
            ]}
          />
          <View style={styles.content}>
            <Image
              source={require('../../assets/diplabs-logo.png')}
              resizeMode="contain"
              style={styles.logo}
              accessibilityLabel="Logo DIPLabs"
            />
          </View>
        </ImageBackground>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.yellow} />
          <Text style={[styles.text, { color: colors.muted }]}>
            Menyiapkan sesi Anda…
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  landing: {
    flex: 1,
    overflow: 'hidden',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  backgroundImage: { opacity: 0.22 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    flex: 1,
    paddingHorizontal: 32,
    paddingVertical: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: { width: '78%', maxWidth: 285, height: 235 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  text: {
    fontSize: 14,
  },
});
