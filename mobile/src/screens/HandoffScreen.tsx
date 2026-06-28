import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ScreenScroll } from '../components/ScreenScroll';
import { PrimaryButton } from '../ui';
import { colors, fonts } from '../theme';
import { useStore } from '../store';

export function HandoffScreen() {
  const title = useStore((s) => s.handoffTitle);
  const sub = useStore((s) => s.handoffSub);
  const btn = useStore((s) => s.handoffBtn);
  const continueLocalGame = useStore((s) => s.continueLocalGame);

  return (
    <ScreenScroll>
      <View style={styles.card}>
        <Text style={styles.emoji}>📱</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
        <PrimaryButton title={btn} onPress={continueLocalGame} />
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
  },
  emoji: { fontSize: 48, marginBottom: 16 },
  title: { fontFamily: fonts.display, fontSize: 36, letterSpacing: 3, color: colors.text, marginBottom: 8, textAlign: 'center' },
  sub: { fontSize: 14, color: colors.muted, lineHeight: 22, textAlign: 'center', marginBottom: 24, fontFamily: fonts.body },
});
