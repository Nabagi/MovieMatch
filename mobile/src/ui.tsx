import React, { useEffect, useRef } from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  StyleSheet,
  Animated,
  type TextStyle,
  type ViewStyle,
  type StyleProp,
  type TextInputProps,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';
import { colors, fonts } from './theme';
import { useStore } from './store';

// ── Gradient text (logo / banners) ───────────────────────────
export function GradientText({
  children,
  style,
  gradient = [colors.gradStart, colors.gradEnd],
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  gradient?: [string, string, ...string[]];
}) {
  return (
    <MaskedView
      maskElement={
        <Text style={[style, { backgroundColor: 'transparent' }]}>{children}</Text>
      }
    >
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <Text style={[style, { opacity: 0 }]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
}

export function Logo({ size = 76 }: { size?: number }) {
  return (
    <GradientText
      style={{ fontFamily: fonts.display, fontSize: size, letterSpacing: 4, lineHeight: size * 1.02 }}
    >
      MovieMatch
    </GradientText>
  );
}

export function StepTitle({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[styles.stepTitle, style]}>{children}</Text>
  );
}

// ── Buttons ──────────────────────────────────────────────────
export function PrimaryButton({
  title,
  onPress,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable onPress={disabled ? undefined : onPress} style={[{ width: '100%' }, style]}>
      {({ pressed }) => (
        <LinearGradient
          colors={[colors.accent, '#ff6b35']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btn, { opacity: disabled ? 0.5 : pressed ? 0.88 : 1 }]}
        >
          <Text style={styles.btnText}>{title}</Text>
        </LinearGradient>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  style,
}: {
  title: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, styles.btnSecondary, pressed && { borderColor: colors.accent }, style]}
    >
      <Text style={styles.btnText}>{title}</Text>
    </Pressable>
  );
}

type BigVariant = 'start' | 'join' | 'local';
export function BigButton({ title, variant, onPress }: { title: string; variant: BigVariant; onPress: () => void }) {
  const content = <Text style={styles.bigBtnText}>{title}</Text>;
  if (variant === 'join') {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.bigBtn, styles.bigBtnJoin, pressed && { opacity: 0.85 }]}
      >
        {content}
      </Pressable>
    );
  }
  const grad: [string, string] = variant === 'start' ? [colors.accent, '#ff6b35'] : ['#0ea5e9', '#6366f1'];
  return (
    <Pressable onPress={onPress} style={{ width: '100%' }}>
      {({ pressed }) => (
        <LinearGradient
          colors={grad}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.bigBtn, { opacity: pressed ? 0.88 : 1 }]}
        >
          {content}
        </LinearGradient>
      )}
    </Pressable>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.backBtn} hitSlop={10}>
      <Text style={styles.backBtnText}>← Back</Text>
    </Pressable>
  );
}

// ── Pills ────────────────────────────────────────────────────
export function Pill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.pill, selected && styles.pillSel]}>
      <Text style={[styles.pillText, selected && styles.pillTextSel]}>{label}</Text>
    </Pressable>
  );
}

// ── Text input ───────────────────────────────────────────────
export const Field = React.forwardRef<TextInput, TextInputProps>((props, ref) => {
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.muted}
      style={[styles.input, props.style]}
      {...props}
    />
  );
});
Field.displayName = 'Field';

// ── Toast (driven by store) ──────────────────────────────────
export function Toast() {
  const msg = useStore((s) => s.toastMsg);
  const token = useStore((s) => s.toastToken);
  const y = useRef(new Animated.Value(80)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!token || !msg) return;
    Animated.parallel([
      Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 7 }),
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(y, { toValue: 80, duration: 250, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start();
    }, 2600);
    return () => clearTimeout(t);
  }, [token, msg, y, opacity]);

  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { transform: [{ translateY: y }], opacity }]}>
      <Text style={styles.toastText}>{msg}</Text>
    </Animated.View>
  );
}

// ── Loading overlay (driven by store) ────────────────────────
export function LoadingOverlay() {
  const text = useStore((s) => s.loadingText);
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!text) return;
    const anim = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 800, useNativeDriver: true }),
    );
    anim.start();
    return () => anim.stop();
  }, [text, spin]);
  if (!text) return null;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.spinner, { transform: [{ rotate }] }]} />
      <Text style={styles.loadTxt}>{text.toUpperCase()}</Text>
    </View>
  );
}

// ── Pulse dot ────────────────────────────────────────────────
export function PulseDot() {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 0.4, duration: 750, useNativeDriver: true }),
        Animated.timing(a, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [a]);
  return <Animated.View style={[styles.pulse, { opacity: a, transform: [{ scale: a }] }]} />;
}

const styles = StyleSheet.create({
  stepTitle: { fontFamily: fonts.display, fontSize: 30, letterSpacing: 2.5, color: colors.text, alignSelf: 'flex-start' },
  btn: {
    width: '100%',
    paddingVertical: 15,
    paddingHorizontal: 14,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  btnText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, letterSpacing: 0.3 },
  bigBtn: { width: '100%', paddingVertical: 22, paddingHorizontal: 20, borderRadius: 20, alignItems: 'center' },
  bigBtnJoin: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bigBtnText: { fontFamily: fonts.display, fontSize: 28, letterSpacing: 2.5, color: '#fff' },
  backBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  backBtnText: { color: colors.muted, fontFamily: fonts.body, fontSize: 14 },
  pill: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    minHeight: 38,
    justifyContent: 'center',
  },
  pillSel: { backgroundColor: 'rgba(230,60,100,0.15)', borderColor: colors.accent },
  pillText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  pillTextSel: { color: colors.text },
  input: {
    width: '100%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  toast: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: 'rgba(22,22,42,0.97)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 20,
    zIndex: 200,
  },
  toastText: { color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    backgroundColor: 'rgba(8,8,16,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  spinner: {
    width: 38,
    height: 38,
    borderWidth: 3,
    borderColor: colors.border,
    borderTopColor: colors.accent,
    borderRadius: 19,
  },
  loadTxt: { fontSize: 12, color: colors.muted, letterSpacing: 2, fontFamily: fonts.body },
  pulse: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginRight: 8 },
});
