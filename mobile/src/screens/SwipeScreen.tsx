import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientText } from '../ui';
import { colors, fonts } from '../theme';
import { SwipeCard, BehindCard, type SwipeCardHandle } from '../components/SwipeCard';
import { useStore } from '../store';
import { fetchPreview, hasPreviewCached } from '../api/itunes';
import { fetchBackdrops } from '../api/tmdb';
import * as audio from '../audio';
import type { Vote } from '../types';

function MusicBar({ visible }: { visible: boolean }) {
  const bars = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0.4))).current;
  useEffect(() => {
    if (!visible) return;
    const anims = bars.map((b, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(b, { toValue: 1, duration: 500, delay: i * 80, useNativeDriver: true }),
          Animated.timing(b, { toValue: 0.3, duration: 500, useNativeDriver: true }),
        ]),
      ),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [visible, bars]);
  if (!visible) return null;
  return (
    <View style={styles.musicBar}>
      {bars.map((b, i) => (
        <Animated.View key={i} style={[styles.musicSpan, { transform: [{ scaleY: b }] }]} />
      ))}
    </View>
  );
}

export function SwipeScreen() {
  const insets = useSafeAreaInsets();
  const movies = useStore((s) => s.movies);
  const idx = useStore((s) => s.idx);
  const myName = useStore((s) => s.myName);
  const muted = useStore((s) => s.muted);
  const musicBar = useStore((s) => s.musicBar);
  const toggleMute = useStore((s) => s.toggleMute);
  const setMusicBar = useStore((s) => s.setMusicBar);
  const recordVote = useStore((s) => s.recordVote);
  const saveHiddenMovie = useStore((s) => s.saveHiddenMovie);
  const toast = useStore((s) => s.toast);

  const cardRef = useRef<SwipeCardHandle>(null);
  const active = movies[idx];
  const next = movies[idx + 1];

  // Soundtrack preview for the active card (ported from onCardChanged).
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    audio.stopPreview();
    setMusicBar(false);
    (async () => {
      const url = await fetchPreview(active);
      if (cancelled) return;
      const playing = await audio.playPreview(url);
      if (!cancelled) setMusicBar(playing);
    })();
    if (next && !hasPreviewCached(next.id)) fetchPreview(next).catch(() => {});
    if (next) fetchBackdrops(next.id).catch(() => {}); // prefetch next card's slideshow
    return () => {
      cancelled = true;
    };
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => audio.stopPreview();
  }, []);

  const onVote = (v: Vote) => {
    if (active) recordVote(active.id, v);
  };
  const onWatched = (movie: { id: number }) => {
    saveHiddenMovie(movie as any);
    toast('Saved — won’t show again 👁');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.layout}>
        <View style={styles.hdr}>
          <GradientText style={styles.logoSm}>MovieMatch</GradientText>
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {myName || 'You'}
            </Text>
          </View>
          <View style={styles.hdrRight}>
            <MusicBar visible={musicBar} />
            <Pressable style={styles.muteBtn} onPress={toggleMute}>
              <Text style={{ fontSize: 14 }}>{muted ? '🔇' : '🔊'}</Text>
            </Pressable>
            <Text style={styles.prog}>
              {Math.min(idx + 1, movies.length)}/{movies.length}
            </Text>
          </View>
        </View>

        <View style={styles.cardArea}>
          <View style={styles.cardStack}>
            {next && <BehindCard key={`b-${next.id}`} movie={next} />}
            {active && (
              <SwipeCard key={`a-${active.id}`} ref={cardRef} movie={active} onVote={onVote} onWatched={onWatched} />
            )}
          </View>
        </View>

        <View style={styles.actRow}>
          <Pressable style={[styles.actBtn, styles.actNo]} onPress={() => cardRef.current?.fling('left')}>
            <Text style={[styles.actIcon, { color: colors.accent }]}>✕</Text>
          </Pressable>
          <Pressable style={[styles.actBtn, styles.actMaybe]} onPress={() => cardRef.current?.fling('down')}>
            <Text style={[styles.actIcon, { color: colors.accent2, fontSize: 24 }]}>?</Text>
          </Pressable>
          <Pressable style={[styles.actBtn, styles.actYes]} onPress={() => cardRef.current?.fling('right')}>
            <Text style={[styles.actIcon, { color: colors.match, fontSize: 32 }]}>♥</Text>
          </Pressable>
        </View>

        <Text style={styles.hint}>Swipe right to watch · left to skip · down for maybe</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  layout: { flex: 1, width: '100%', maxWidth: 380, alignSelf: 'center', paddingHorizontal: 16 },
  hdr: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  logoSm: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 2 },
  badge: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 12,
    maxWidth: 110,
  },
  badgeText: { fontSize: 12, color: colors.accent2, fontFamily: fonts.body },
  hdrRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  musicBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 16 },
  musicSpan: { width: 3, height: 14, backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 2 },
  muteBtn: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  prog: { fontSize: 12, color: colors.muted, fontFamily: fonts.body },
  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 0 },
  cardStack: { width: '100%', height: '100%', maxHeight: 540, position: 'relative' },
  actRow: { flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  actBtn: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  actNo: { width: 58, height: 58, borderColor: colors.accent },
  actMaybe: { width: 58, height: 58, borderColor: colors.accent2 },
  actYes: { width: 72, height: 72, borderColor: colors.match },
  actIcon: { fontSize: 26, fontWeight: '600' },
  hint: { fontSize: 11, color: colors.muted, letterSpacing: 1, textAlign: 'center', paddingBottom: 4, fontFamily: fonts.body },
});
