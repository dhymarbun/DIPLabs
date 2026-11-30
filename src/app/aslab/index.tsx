import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme/tokens';

export default function AslabDashboardScreen() {
  const { authUser } = useAuth();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.welcome}>Selamat datang, {authUser?.name}</Text>
        <Text style={styles.role}>Asisten Laboratorium</Text>
        <Text style={styles.info}>
          Dashboard pengelolaan laboratorium, distribusi praktikan/asprak, dan keuangan.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Fitur Aslab (Coming Soon)</Text>
        <Text style={styles.feature}>• CRUD Laboratorium</Text>
        <Text style={styles.feature}>• Distribusi Praktikan & Asprak</Text>
        <Text style={styles.feature}>• Bulk Import (Lab, Praktikan, Asprak)</Text>
        <Text style={styles.feature}>• Dashboard Operasional & Keuangan</Text>
        <Text style={styles.feature}>• Konfigurasi Grace Period & Denda</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  welcome: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.yellow,
    marginBottom: 12,
  },
  info: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  feature: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 24,
  },
});
