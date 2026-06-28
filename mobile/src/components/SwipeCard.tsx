import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  runOnJS,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { colors, fonts } from '../theme';
import { GENRE_BG, GENRE_NAMES } from '../constants';
import { fetchBackdrops } from '../api/tmdb';
import type { Movie, Vote } from '../types';

export type SwipeDir = 'right' | 'left' | 'down';
export interface SwipeCardHandle {
  fling: (dir: SwipeDir) => void;
}

// ── Visual face shared by active + behind cards ──────────────
function CardFace({ movie, isActive }: { movie: Movie; isActive: boolean }) {
  const [slides, setSlides] = useState<string[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  const bg = GENRE_BG[movie.genre] || colors.surface;

  // Backdrop slideshow (active card only), ported from startSlideshow().
  useEffect(() => {
    if (!isActive) return;
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    setSlideIdx(0);
    setSlides([]);
    fetchBackdrops(movie.id).then((imgs) => {
      if (!alive || !imgs || imgs.length < 2) return;
      setSlides(imgs);
      timer = setInterval(() => {
        setSlideIdx((i) => (i + 1) % imgs.length);
      }, 1200);
    });
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [movie.id, isActive]);

  const source = slides.length >= 2 ? slides[slideIdx] : movie.poster || undefined;
  const tags = movie.genres
    .slice(0, 3)
    .map((g) => GENRE_NAMES[g])
    .filter(Boolean);

  return (
    <View style={styles.face}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ fontSize: 80 }}>{movie.emoji}</Text>
      </View>
      {source ? (
        <Image
          source={{ uri: source }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={600}
          cachePolicy="memory-disk"
        />
      ) : null}

      <View style={styles.info} pointerEvents="box-none">
        <Text style={styles.title} numberOfLines={2}>
          {movie.title}
        </Text>
        <Text style={styles.meta}>
          ⭐ {movie.rating} · {movie.year}
        </Text>
        <View style={styles.tagRow}>
          {tags.map((t) => (
            <View key={t} style={styles.tag}>
              <Text style={styles.tagText}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

// ── Behind (next) card — static, scaled down ─────────────────
export function BehindCard({ movie }: { movie: Movie }) {
  return (
    <View style={[styles.card, styles.behind]} pointerEvents="none">
      <CardFace movie={movie} isActive={false} />
    </View>
  );
}

// ── Active card — draggable ──────────────────────────────────
interface Props {
  movie: Movie;
  onVote: (vote: Vote) => void;
  onWatched: (movie: Movie) => void;
}

export const SwipeCard = forwardRef<SwipeCardHandle, Props>(({ movie, onVote, onWatched }, ref) => {
  const { width, height } = useWindowDimensions();
  const transX = useSharedValue(0);
  const rawY = useSharedValue(0);
  const flung = useRef(false);

  const vote = (v: Vote) => {
    if (flung.current) return;
    flung.current = true;
    onVote(v);
  };

  const flyOut = (dir: SwipeDir) => {
    if (flung.current) return;
    if (dir === 'right') {
      transX.value = withTiming(width * 1.5, { duration: 280 }, () => runOnJS(vote)(true));
    } else if (dir === 'left') {
      transX.value = withTiming(-width * 1.5, { duration: 280 }, () => runOnJS(vote)(false));
    } else {
      rawY.value = withTiming(height * 6, { duration: 280 }, () => runOnJS(vote)('maybe'));
    }
  };

  useImperativeHandle(ref, () => ({ fling: flyOut }));

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      transX.value = e.translationX;
      rawY.value = e.translationY;
    })
    .onEnd(() => {
      const dx = transX.value;
      const dy = rawY.value;
      if (dy > 110 && Math.abs(dx) < 130) {
        rawY.value = withTiming(height * 6, { duration: 300 }, () => runOnJS(vote)('maybe'));
      } else if (dx > 80) {
        transX.value = withTiming(width * 1.5, { duration: 300 }, () => runOnJS(vote)(true));
      } else if (dx < -80) {
        transX.value = withTiming(-width * 1.5, { duration: 300 }, () => runOnJS(vote)(false));
      } else {
        transX.value = withSpring(0);
        rawY.value = withSpring(0);
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: transX.value },
      { translateY: rawY.value * 0.35 },
      { rotate: `${transX.value * 0.08}deg` },
    ],
  }));

  const yesStamp = useAnimatedStyle(() => ({
    opacity: interpolate(transX.value, [70, 130], [0, 1], Extrapolation.CLAMP),
  }));
  const noStamp = useAnimatedStyle(() => ({
    opacity: interpolate(transX.value, [-70, -130], [0, 1], Extrapolation.CLAMP),
  }));
  const maybeStamp = useAnimatedStyle(() => ({
    opacity:
      Math.abs(transX.value) < 120
        ? interpolate(rawY.value, [75, 145], [0, 1], Extrapolation.CLAMP)
        : 0,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, cardStyle]}>
        <CardFace movie={movie} isActive />

        <Animated.View style={[styles.stamp, styles.stampYes, yesStamp]}>
          <Text style={[styles.stampText, { color: colors.match }]}>WATCH</Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampNo, noStamp]}>
          <Text style={[styles.stampText, { color: colors.accent }]}>SKIP</Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampMaybe, maybeStamp]}>
          <Text style={[styles.stampText, { color: colors.accent2 }]}>MAYBE</Text>
        </Animated.View>

        <Pressable
          style={styles.watchedBtn}
          onPress={() => {
            if (flung.current) return;
            onWatched(movie);
            flyOut('left');
          }}
        >
          <Text style={styles.watchedText}>👁 Already watched</Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
});
SwipeCard.displayName = 'SwipeCard';

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 12,
  },
  behind: { transform: [{ scale: 0.93 }, { translateY: 18 }] },
  face: { flex: 1, borderRadius: 22, overflow: 'hidden' },
  info: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 80,
    paddingHorizontal: 18,
    paddingBottom: 18,
    // gradient-ish dark scrim approximated with translucent black
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  title: { fontFamily: fonts.display, fontSize: 26, letterSpacing: 1, lineHeight: 28, color: colors.text },
  meta: { fontSize: 11, color: 'rgba(255,255,255,0.45)', marginTop: 4, marginBottom: 6 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  tagText: { fontSize: 10, color: 'rgba(255,255,255,0.7)' },
  watchedBtn: {
    position: 'absolute',
    bottom: 18,
    right: 18,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
    zIndex: 30,
  },
  watchedText: { color: 'rgba(255,255,255,0.82)', fontFamily: fonts.body, fontSize: 11 },
  stamp: {
    position: 'absolute',
    top: 26,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 3,
    zIndex: 20,
  },
  stampYes: { left: 14, borderColor: colors.match, transform: [{ rotate: '-15deg' }] },
  stampNo: { right: 14, borderColor: colors.accent, transform: [{ rotate: '15deg' }] },
  stampMaybe: { left: '50%', top: undefined, bottom: 110, borderColor: colors.accent2, transform: [{ translateX: -63 }] },
  stampText: { fontFamily: fonts.display, fontSize: 34, letterSpacing: 3 },
});
