import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ScreenScroll } from '../components/ScreenScroll';
import { PulseDot } from '../ui';
import { colors, fonts } from '../theme';

export function RankWaitScreen() {
  return (
    <ScreenScroll>
      <View style={styles.card}>
        <Text style={styles.title}>Almost...</Text>
        <Text style={styles.body}>Your ranking is in!{'\n'}Waiting for everyone...</Text>
        <View style={styles.statusRow}>
          <PulseDot />
          <Text style={styles.statusText}>Waiting...</Text>
        </View>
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
  title: { fontFamily: fonts.display, fontSize: 36, letterSpacing: 3, color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, fontSize: 14, lineHeight: 22, textAlign: 'center', fontFamily: fonts.body },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  statusText: { fontSize: 13, color: colors.muted, fontFamily: fonts.body },
});
