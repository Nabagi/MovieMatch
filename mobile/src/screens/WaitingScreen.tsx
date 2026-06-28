import React from 'react';
import { View, Text, StyleSheet, Pressable, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { ScreenScroll } from '../components/ScreenScroll';
import { PrimaryButton, PulseDot } from '../ui';
import { colors, fonts } from '../theme';
import { useStore, getActivePlayerIds, getPlayerName, getMaxPlayers } from '../store';

function inviteLink(code: string) {
  return `https://movie-match-three-mauve.vercel.app/?room=${encodeURIComponent(code)}`;
}

export function WaitingScreen() {
  const code = useStore((s) => s.roomCode);
  const room = useStore((s) => s.lastRoomData);
  const isHost = useStore((s) => s.isHost);
  const playerId = useStore((s) => s.playerId);
  const startOnlineGame = useStore((s) => s.startOnlineGame);
  const toast = useStore((s) => s.toast);

  const ids = getActivePlayerIds(room);
  const max = getMaxPlayers(room);
  const canStart = isHost && room?.status === 'waiting' && ids.length >= 2;
  const statusText =
    room?.status === 'playing'
      ? 'Starting game...'
      : ids.length < 2
        ? 'Waiting for players...'
        : `${ids.length}/${max} players joined`;

  const shareLink = async () => {
    try {
      await Share.share({ message: `Join my MovieMatch room: ${code}\n${inviteLink(code)}` });
    } catch {}
  };
  const copyCode = async () => {
    if (!code || code === '----') return toast('No room code yet');
    await Clipboard.setStringAsync(code);
    toast('Room code copied! 📋');
  };

  return (
    <ScreenScroll>
      <View style={styles.card}>
        <Text style={styles.codeLabel}>ROOM CODE</Text>
        <Text style={styles.code}>{code || '----'}</Text>

        <View style={styles.inviteRow}>
          <Pressable style={[styles.copyBtn, styles.copyPrimary]} onPress={shareLink}>
            <Text style={styles.copyPrimaryText}>🔗 Share Link</Text>
          </Pressable>
          <Pressable style={[styles.copyBtn, styles.copyAlt]} onPress={copyCode}>
            <Text style={styles.copyAltText}>📋 Copy Code</Text>
          </Pressable>
        </View>

        <View style={styles.playerList}>
          {ids.map((id) => {
            const me = id === playerId ? ' · you' : '';
            const role = id === 'host' ? 'Host' : 'Joined';
            return (
              <View key={id} style={styles.player}>
                <Text style={styles.playerName}>
                  {getPlayerName(room, id)}
                  {me}
                </Text>
                <Text style={styles.playerRole}>{role}</Text>
              </View>
            );
          })}
          {ids.length < max && (
            <View style={styles.player}>
              <Text style={styles.playerName}>Waiting...</Text>
              <Text style={styles.playerRole}>
                {ids.length}/{max}
              </Text>
            </View>
          )}
        </View>

        {canStart && (
          <PrimaryButton
            title={ids.length >= max ? 'Start Game →' : `Start with ${ids.length} players →`}
            onPress={startOnlineGame}
            style={{ marginTop: 16 }}
          />
        )}

        <Text style={styles.note}>
          Share this invite with your group.{'\n'}Everyone swipes the same movies independently.{'\n'}Matches reveal
          when everyone is done.
        </Text>

        <View style={styles.statusRow}>
          <PulseDot />
          <Text style={styles.statusText}>{statusText}</Text>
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
  codeLabel: { fontSize: 11, color: colors.muted, letterSpacing: 3 },
  code: { fontFamily: fonts.display, fontSize: 60, letterSpacing: 12, color: colors.accent2, marginVertical: 8 },
  inviteRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  copyBtn: { flex: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', borderWidth: 1 },
  copyPrimary: { backgroundColor: 'rgba(245,166,35,0.1)', borderColor: 'rgba(245,166,35,0.25)' },
  copyPrimaryText: { color: colors.accent2, fontFamily: fonts.body, fontSize: 12 },
  copyAlt: { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: colors.border },
  copyAltText: { color: colors.text, fontFamily: fonts.body, fontSize: 12 },
  playerList: { width: '100%', gap: 7, marginTop: 18 },
  player: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  playerName: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.text },
  playerRole: { color: colors.muted, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  note: { fontSize: 12, color: colors.muted, marginTop: 14, lineHeight: 20, textAlign: 'center', fontFamily: fonts.body },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 24 },
  statusText: { fontSize: 13, color: colors.muted, fontFamily: fonts.body },
});
