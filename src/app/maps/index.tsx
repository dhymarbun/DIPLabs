import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { StateView } from '../../components/shared/StateView';
import { GeoCoordinates, Laboratory } from '../../types/location';
import {
  subscribeLaboratories,
  watchDeviceLocation,
} from '../../services/location';
import { pressedFeedback, radius } from '../../theme/tokens';

function matches(session: { labId?: string; room?: string }, lab: Laboratory) {
  return (
    session.labId === lab.id ||
    session.room?.toLowerCase() === lab.room.toLowerCase() ||
    session.room?.toLowerCase() === lab.name.toLowerCase()
  );
}

export default function LaboratoryMapScreen() {
  const mapRef = useRef<MapView>(null);
  const { sessions } = useAttendance();
  const { colors, isDark } = useTheme();
  const [laboratories, setLaboratories] = useState<Laboratory[]>([]);
  const [selected, setSelected] = useState<Laboratory>();

  const focusLaboratory = (lab: Laboratory) => {
    setSelected(lab);
    mapRef.current?.animateToRegion(
      {
        latitude: lab.latitude,
        longitude: lab.longitude,
        latitudeDelta: 0.004,
        longitudeDelta: 0.004,
      },
      350
    );
  };
  const [userLocation, setUserLocation] = useState<GeoCoordinates>();
  const [locationMessage, setLocationMessage] = useState(
    'Mencari lokasi perangkat...'
  );

  useEffect(
    () =>
      subscribeLaboratories(setLaboratories, () =>
        setLocationMessage('Data laboratorium gagal dimuat.')
      ),
    []
  );
  useEffect(
    () =>
      watchDeviceLocation(
        (coords) => {
          setUserLocation(coords);
          setLocationMessage('Lokasi Anda:');
        },
        (error) =>
          setLocationMessage(
            error === 'denied'
              ? 'Izin lokasi ditolak.'
              : 'Lokasi perangkat tidak tersedia.'
          )
      ),
    []
  );

  const active = useMemo(
    () =>
      selected
        ? sessions.find(
            (session) => matches(session, selected) && session.status === 'open'
          )
        : undefined,
    [selected, sessions]
  );

  const next = useMemo(
    () =>
      selected
        ? sessions
            .filter(
              (session) =>
                matches(session, selected) && session.status === 'upcoming'
            )
            .sort((a, b) =>
              `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)
            )[0]
        : undefined,
    [selected, sessions]
  );

  const initialRegion = laboratories[0]
    ? {
        latitude: laboratories[0].latitude,
        longitude: laboratories[0].longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }
    : undefined;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View>
            <Text style={[styles.title, { color: colors.ink }]}>
              Peta Laboratorium
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Lokasi dan radius presensi laboratorium secara real-time
            </Text>
          </View>

          <View
            style={[
              styles.map,
              { backgroundColor: colors.cardAlt, borderColor: colors.border },
            ]}
          >
            {initialRegion ? (
              <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                initialRegion={initialRegion}
                showsUserLocation
                userInterfaceStyle={isDark ? 'dark' : 'light'}
              >
                {laboratories.map((lab) => {
                  const isSelected = selected?.id === lab.id;
                  const labelText = lab.room || lab.name;
                  return (
                    <React.Fragment key={lab.id}>
                      {lab.radiusMeters > 0 ? (
                        <Circle
                          center={{
                            latitude: lab.latitude,
                            longitude: lab.longitude,
                          }}
                          radius={lab.radiusMeters}
                          strokeColor={isSelected ? '#F5B82E' : '#3B82F6'}
                          fillColor={
                            isSelected
                              ? 'rgba(245, 184, 46, 0.25)'
                              : 'rgba(59, 130, 246, 0.14)'
                          }
                          strokeWidth={1.5}
                        />
                      ) : null}
                      <Marker
                        coordinate={{
                          latitude: lab.latitude,
                          longitude: lab.longitude,
                        }}
                        title={lab.name}
                        description={`${lab.room} · Radius ${lab.radiusMeters} m`}
                        onPress={() => focusLaboratory(lab)}
                        anchor={{ x: 0.5, y: 1 }}
                        zIndex={isSelected ? 20 : 10}
                      >
                        <View style={styles.markerWrapper}>
                          <View
                            style={[
                              styles.labelPill,
                              isSelected && styles.labelPillSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.labelText,
                                isSelected && styles.labelTextSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {labelText}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.pinDot,
                              isSelected && styles.pinDotSelected,
                            ]}
                          />
                        </View>
                      </Marker>
                    </React.Fragment>
                  );
                })}
                {userLocation ? (
                  <Marker
                    coordinate={userLocation}
                    title="Lokasi Anda"
                    anchor={{ x: 0.5, y: 0.5 }}
                    zIndex={1}
                    tappable={false}
                  >
                    <View style={styles.markerWrapper}>
                      <View style={styles.userPill}>
                        <Text style={styles.userPillText}>Anda</Text>
                      </View>
                      <View style={styles.userDot} />
                    </View>
                  </Marker>
                ) : null}
              </MapView>
            ) : (
              <View style={styles.mapEmpty}>
                <Text style={[styles.mapLabel, { color: colors.muted }]}>
                  Belum ada lokasi laboratorium
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.location, { color: colors.muted }]}>
            {locationMessage}
            {userLocation
              ? ` ${userLocation.latitude.toFixed(5)}, ${userLocation.longitude.toFixed(5)}`
              : ''}
          </Text>

          {laboratories.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.labChipRow}
            >
              {laboratories.map((lab) => {
                const isSelected = selected?.id === lab.id;
                return (
                  <Pressable
                    key={lab.id}
                    onPress={() => focusLaboratory(lab)}
                    style={({ pressed }) => [
                      styles.labChip,
                      {
                        backgroundColor: isSelected
                          ? colors.yellow
                          : colors.card,
                        borderColor:
                          isSelected || pressed ? colors.yellow : colors.border,
                      },
                      pressed && pressedFeedback,
                    ]}
                  >
                    <Text
                      style={[
                        styles.labChipText,
                        { color: isSelected ? colors.yellowInk : colors.ink },
                      ]}
                    >
                      {lab.room || lab.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {laboratories.length === 0 ? (
            <StateView
              kind="empty"
              title="Belum ada laboratorium"
              message="Aslab perlu menambahkan lokasi laboratorium terlebih dahulu."
            />
          ) : selected ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.heading, { color: colors.ink }]}>
                {selected.name}
              </Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                {selected.room} · Radius {selected.radiusMeters} m
                {selected.description ? ` · ${selected.description}` : ''}
              </Text>
              <Text style={[styles.section, { color: colors.ink }]}>
                Sedang berlangsung
              </Text>
              {active ? (
                <Text style={[styles.muted, { color: colors.successInk }]}>
                  {active.practicalName} · {active.className} ·{' '}
                  {active.startTime}–{active.endTime} ({active.status})
                </Text>
              ) : (
                <Text style={[styles.muted, { color: colors.muted }]}>
                  Tidak ada sesi aktif.
                </Text>
              )}
              <Text style={[styles.section, { color: colors.ink }]}>
                Berikutnya
              </Text>
              {next ? (
                <Text style={[styles.muted, { color: colors.ink }]}>
                  {next.practicalName} · {next.className} · {next.date}{' '}
                  {next.startTime}–{next.endTime}
                </Text>
              ) : (
                <Text style={[styles.muted, { color: colors.muted }]}>
                  Tidak ada sesi berikutnya.
                </Text>
              )}
            </View>
          ) : (
            <StateView
              kind="empty"
              title="Pilih marker laboratorium"
              message="Ketuk pin laboratorium di peta untuk melihat informasi sesi aktif dan berikutnya."
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 28, alignItems: 'center' },
  container: { width: '100%', maxWidth: 640, gap: 14 },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 3 },
  map: {
    height: 330,
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mapEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mapLabel: { fontSize: 13, fontWeight: '600' },
  markerWrapper: { alignItems: 'center' },
  labelPill: {
    backgroundColor: '#1A1F2B',
    borderColor: '#F5B82E',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: 140,
  },
  labelPillSelected: {
    backgroundColor: '#F5B82E',
    borderColor: '#14161C',
  },
  labelText: { fontSize: 11, fontWeight: '700', color: '#F3F4F6' },
  labelTextSelected: { color: '#14161C' },
  pinDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F5B82E',
    marginTop: 2,
    borderWidth: 1.5,
    borderColor: '#14161C',
  },
  pinDotSelected: { backgroundColor: '#14161C', borderColor: '#F5B82E' },
  userPill: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  userPillText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
  userDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#3B82F6',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginTop: 2,
  },
  location: { fontSize: 12 },
  labChipRow: { gap: 8, paddingVertical: 2 },
  labChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  labChipText: { fontSize: 12, fontWeight: '700' },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
  heading: { fontSize: 18, fontWeight: '700' },
  section: { fontSize: 14, fontWeight: '700', marginTop: 6 },
  muted: { fontSize: 13, lineHeight: 19 },
});
