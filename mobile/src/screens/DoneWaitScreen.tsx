import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ScreenScroll } from '../components/ScreenScroll';
import { PulseDot } from '../ui';
import { colors, fonts } from '../theme';
import { useStore, getActivePlayerIds, getPlayerName, playerFinished } from '../store';

export function DoneWaitScreen() {
  const room = useStore((s) => s.lastRoomData);
  const online = useStore((s) => s.online);
  const movieCount = useStore((s) => s.movies.length);

  let status = 'Waiting...';
  if (online && room) {
    const ids = getActivePlayerIds(room);
    status = ids
      .map((id) => {
        const name = getPlayerName(room, id);
        if (playerFinished(room, id, movieCount)) return `${name} ✓`;
        const count = room.votes?.[id] ? Object.keys(room.votes[id]).length : 0;
        return `${name} ${count}/${movieCount}`;
      })
      .join(' · ');
  }

  return (
    <ScreenScroll>
      <View style={styles.card}>
        <Text style={styles.title}>All Done! 🎬</Text>
        <Text style={styles.body}>You've rated all the movies.{'\n'}Waiting for everyone else to finish...</Text>
        <View style={styles.statusRow}>
          <PulseDot />
          <Text style={styles.statusText}>{status}</Text>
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
  title: { fontFamily: fonts.display, fontSize: 40, letterSpacing: 3, color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, fontSize: 14, lineHeight: 22, textAlign: 'center', fontFamily: fonts.body },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  statusText: { fontSize: 13, color: colors.muted, fontFamily: fonts.body, flexShrink: 1 },
});
