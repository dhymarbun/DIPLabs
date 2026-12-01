import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter, useSegments } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useBilling } from '../../context/BillingContext';
import { usePermissions } from '../../context/PermissionContext';
import { useTheme } from '../../context/ThemeContext';
import { normalizeRole } from '../../services/sprint4/role';
import { pressedFeedback, radius } from '../../theme/tokens';

const NAV_ICONS = {
  home: require('../../../assets/icons/home-active.png'),
  calendar: require('../../../assets/icons/calendar-card.png'),
  history: require('../../../assets/icons/history-nav.png'),
  map: require('../../../assets/icons/map-nav.png'),
  file: require('../../../assets/icons/file-nav.png'),
} satisfies Record<string, ImageSourcePropType>;

type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: ImageSourcePropType;
  isActive: (pathname: string) => boolean;
};

const PRAKTIKAN_TABS: NavItem[] = [
  {
    key: 'home',
    label: 'Beranda',
    href: '/praktikan',
    icon: NAV_ICONS.home,
    isActive: (p) => p === '/praktikan' || p === '/praktikan/',
  },
  {
    key: 'jadwal',
    label: 'Jadwal',
    href: '/praktikan/jadwal',
    icon: NAV_ICONS.calendar,
    isActive: (p) =>
      p.startsWith('/praktikan/jadwal') ||
      p.startsWith('/praktikan/presensi') ||
      (p.startsWith('/praktikan/') &&
        !p.startsWith('/praktikan/riwayat') &&
        !p.startsWith('/praktikan/izin') &&
        !p.startsWith('/praktikan/tagihan') &&
        !p.startsWith('/praktikan/pembayaran')),
  },
  {
    key: 'tagihan',
    label: 'Tagihan',
    href: '/praktikan/tagihan',
    icon: NAV_ICONS.history,
    isActive: (p) =>
      p.startsWith('/praktikan/tagihan') || p.startsWith('/praktikan/pembayaran'),
  },
  {
    key: 'maps',
    label: 'Peta',
    href: '/maps',
    icon: NAV_ICONS.map,
    isActive: (p) => p.startsWith('/maps'),
  },
  {
    key: 'izin',
    label: 'Izin',
    href: '/praktikan/izin',
    icon: NAV_ICONS.file,
    isActive: (p) => p.startsWith('/praktikan/izin'),
  },
];

const ASPRAK_TABS: NavItem[] = [
  {
    key: 'home',
    label: 'Beranda',
    href: '/asprak',
    icon: NAV_ICONS.home,
    isActive: (p) =>
      p === '/asprak' ||
      p === '/asprak/' ||
      (p.startsWith('/asprak/') &&
        !p.startsWith('/asprak/izin') &&
        !p.startsWith('/asprak/praktikum')),
  },
  {
    key: 'praktikum',
    label: 'Praktikum',
    href: '/asprak/praktikum',
    icon: NAV_ICONS.calendar,
    isActive: (p) => p.startsWith('/asprak/praktikum'),
  },
  {
    key: 'maps',
    label: 'Peta Lab',
    href: '/maps',
    icon: NAV_ICONS.map,
    isActive: (p) => p.startsWith('/maps'),
  },
  {
    key: 'izin',
    label: 'Daftar Izin',
    href: '/asprak/izin',
    icon: NAV_ICONS.file,
    isActive: (p) => p.startsWith('/asprak/izin'),
  },
];

const ASLAB_TABS: NavItem[] = [
  {
    key: 'home',
    label: 'Beranda',
    href: '/aslab',
    icon: NAV_ICONS.home,
    isActive: (p) => p === '/aslab' || p === '/aslab/',
  },
  {
    key: 'lab',
    label: 'Kelola Lab',
    href: '/aslab/laboratorium',
    icon: NAV_ICONS.calendar,
    isActive: (p) => p.startsWith('/aslab/laboratorium'),
  },
  {
    key: 'dashboard',
    label: 'Dashboard',
    href: '/aslab/dashboard',
    icon: NAV_ICONS.history,
    isActive: (p) => p.startsWith('/aslab/dashboard'),
  },
  {
    key: 'maps',
    label: 'Peta',
    href: '/maps',
    icon: NAV_ICONS.map,
    isActive: (p) => p.startsWith('/maps'),
  },
];

export type TabSlideAnimation = 'slide_from_right' | 'slide_from_left';

let pendingTabAnimation: TabSlideAnimation = 'slide_from_right';

export function setTabSlideAnimation(animation: TabSlideAnimation): void {
  pendingTabAnimation = animation;
}

export function getTabSlideAnimation(): TabSlideAnimation {
  return pendingTabAnimation;
}

const VISIBLE_AREAS = ['praktikan', 'asprak', 'aslab', 'maps'];

export function AppBottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const segments = useSegments();
  const { authUser } = useAuth();
  const { myInvoices } = useBilling();
  const { pendingPermissions } = usePermissions();
  const { colors, bottomNavHidden } = useTheme();
  const insets = useSafeAreaInsets();

  const area = String(segments[0] ?? '');
  if (!authUser || bottomNavHidden || !VISIBLE_AREAS.includes(area)) {
    return null;
  }

  const role = normalizeRole(authUser.role);
  const tabs =
    role === 'aslab'
      ? ASLAB_TABS
      : role === 'asprak'
        ? ASPRAK_TABS
        : PRAKTIKAN_TABS;

  const activeIndex = tabs.findIndex((t) => t.isActive(pathname));
  const unpaidFineCount = myInvoices.filter(
    (inv) =>
      inv.status === 'unpaid' ||
      inv.status === 'pending' ||
      inv.status === 'failed'
  ).length;

  const badgeCountFor = (tabKey: string): number => {
    if (role === 'asprak' && tabKey === 'izin') return pendingPermissions.length;
    if (role === 'praktikan' && tabKey === 'tagihan') return unpaidFineCount;
    return 0;
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.navBg,
          borderTopColor: colors.navBorder,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      <View style={styles.inner}>
        {tabs.map((tab, index) => {
          const active = index === activeIndex;
          const tint = active ? colors.navActiveInk : colors.navInactiveInk;
          const badgeCount = badgeCountFor(tab.key);
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (!active) {
                  if (activeIndex !== -1 && index < activeIndex) {
                    setTabSlideAnimation('slide_from_left');
                  } else {
                    setTabSlideAnimation('slide_from_right');
                  }
                  router.replace(tab.href);
                }
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.item,
                active && { backgroundColor: colors.navActiveBg },
                pressed && [
                  pressedFeedback,
                  !active && { backgroundColor: colors.cardAlt },
                ],
              ]}
            >
              <View style={styles.iconWrap}>
                <Image
                  source={tab.icon}
                  resizeMode="contain"
                  style={[styles.icon, { tintColor: tint }]}
                />
                {badgeCount > 0 ? (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.danger },
                    ]}
                  >
                    <Text style={styles.badgeText}>
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  { color: tint },
                  active && styles.labelActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 640,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
    gap: 3,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 21,
    height: 21,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 999,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  labelActive: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
