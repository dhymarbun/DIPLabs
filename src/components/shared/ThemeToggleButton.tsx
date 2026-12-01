import React, { useRef, useState } from 'react';
import {
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { pressedFeedback, radius, ThemePreference } from '../../theme/tokens';

const OPTIONS: { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'Mode terang' },
  { key: 'dark', label: 'Mode gelap' },
  { key: 'system', label: 'Ikuti sistem' },
];

const POPOVER_WIDTH = 148;
const SUN_RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function ThemeGlyph({
  mode,
  size = 18,
  color,
  cutoutColor,
}: {
  mode: ThemePreference;
  size?: number;
  color: string;
  cutoutColor: string;
}) {
  if (mode === 'light') {
    const coreSize = Math.round(size * 0.42);
    const rayWidth = 2;
    const rayHeight = Math.max(3, Math.round(size * 0.19));
    const rayOffset = Math.round(size * 0.37);

    return (
      <View
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: coreSize,
            height: coreSize,
            borderRadius: radius.pill,
            backgroundColor: color,
          }}
        />
        {SUN_RAY_ANGLES.map((deg) => (
          <View
            key={deg}
            style={{
              position: 'absolute',
              width: rayWidth,
              height: rayHeight,
              borderRadius: 1,
              backgroundColor: color,
              transform: [{ rotate: `${deg}deg` }, { translateY: -rayOffset }],
            }}
          />
        ))}
      </View>
    );
  }

  if (mode === 'dark') {
    const moonSize = Math.round(size * 0.82);
    const cutoutSize = Math.round(moonSize * 0.82);

    return (
      <View
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: moonSize,
            height: moonSize,
            borderRadius: radius.pill,
            backgroundColor: color,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              position: 'absolute',
              width: cutoutSize,
              height: cutoutSize,
              borderRadius: radius.pill,
              backgroundColor: cutoutColor,
              top: -Math.round(moonSize * 0.1),
              right: -Math.round(moonSize * 0.22),
            }}
          />
        </View>
      </View>
    );
  }

  const circleSize = Math.round(size * 0.84);
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: circleSize,
          height: circleSize,
          borderRadius: radius.pill,
          borderWidth: 1.8,
          borderColor: color,
          flexDirection: 'row',
          overflow: 'hidden',
        }}
      >
        <View style={{ flex: 1, backgroundColor: color }} />
        <View style={{ flex: 1, backgroundColor: 'transparent' }} />
      </View>
    </View>
  );
}

export function ThemeToggleButton({
  compact: _compact = false,
}: {
  compact?: boolean;
}) {
  const { preference, colors, setPreference } = useTheme();
  const triggerRef = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ top: 72, left: 16 });

  const triggerColor = colors.ink;

  const handleOpen = () => {
    const screenWidth = Dimensions.get('window').width;
    if (triggerRef.current && triggerRef.current.measureInWindow) {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        const desiredLeft = x + width - POPOVER_WIDTH;
        const clampedLeft = Math.max(
          12,
          Math.min(desiredLeft, screenWidth - POPOVER_WIDTH - 12)
        );
        setAnchor({
          top: y + height + 8,
          left: clampedLeft,
        });
        setOpen(true);
      });
    } else {
      setAnchor({ top: 72, left: Math.max(12, screenWidth - POPOVER_WIDTH - 20) });
      setOpen(true);
    }
  };

  return (
    <View ref={triggerRef} collapsable={false}>
      <Pressable
        onPress={handleOpen}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Pilih tema tampilan"
        style={({ pressed }) => [
          styles.circle,
          {
            backgroundColor: colors.cardAlt,
            borderColor: open || pressed ? colors.ink : colors.border,
          },
          pressed && styles.pressed,
        ]}
      >
        <ThemeGlyph
          mode={preference}
          size={18}
          color={triggerColor}
          cutoutColor={colors.cardAlt}
        />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View
            style={[
              styles.popover,
              {
                top: anchor.top,
                left: anchor.left,
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            {OPTIONS.map((opt) => {
              const selected = preference === opt.key;
              const optionBg = selected ? colors.ink : colors.cardAlt;
              const optionInk = selected ? colors.canvas : colors.ink;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    setPreference(opt.key);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={opt.label}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.optionCircle,
                    {
                      backgroundColor: optionBg,
                      borderColor: selected ? colors.ink : colors.border,
                      borderWidth: 1,
                    },
                    pressed && pressedFeedback,
                  ]}
                >
                  <ThemeGlyph
                    mode={opt.key}
                    size={20}
                    color={optionInk}
                    cutoutColor={optionBg}
                  />
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.9 }],
  },
  backdrop: {
    flex: 1,
  },
  popover: {
    position: 'absolute',
    width: POPOVER_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 8,
  },
  optionCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
