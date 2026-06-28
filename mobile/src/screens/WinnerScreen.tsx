import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { ScreenScroll } from '../components/ScreenScroll';
import { GradientText, SecondaryButton } from '../ui';
import { colors, fonts } from '../theme';
import { useStore } from '../store';

export function WinnerScreen() {
  const movie = useStore((s) => s.winnerMovie);
  const banner = useStore((s) => s.winnerBanner);
  const sub = useStore((s) => s.winnerSub);
  const playAgain = useStore((s) => s.playAgain);

  const bannerText = (banner || '').replace(/\|/g, '\n');

  return (
    <ScreenScroll center={false}>
      <View style={{ alignItems: 'center', width: '100%' }}>
        <GradientText style={styles.banner} gradient={[colors.accent2, '#ff6b35']}>
          {bannerText}
        </GradientText>
        <Text style={styles.sub}>{(sub || '').toUpperCase()}</Text>

        {movie && (
          <View style={styles.card}>
            {movie.poster ? (
              <Image source={{ uri: movie.poster }} style={styles.poster} contentFit="cover" />
            ) : (
              <View style={[styles.poster, styles.posterFallback]}>
                <Text style={{ fontSize: 80 }}>{movie.emoji}</Text>
              </View>
            )}
            <View style={styles.info}>
              <Text style={styles.title}>{movie.title}</Text>
              <Text style={styles.meta}>
                ⭐ {movie.rating} · {movie.year}
              </Text>
              <Text style={styles.desc}>{movie.desc}</Text>
            </View>
          </View>
        )}

        <SecondaryButton title="Play Again" onPress={playAgain} />
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  banner: { fontFamily: fonts.display, fontSize: 56, letterSpacing: 3, textAlign: 'center', lineHeight: 56, marginBottom: 6 },
  sub: { fontSize: 11, color: colors.muted, letterSpacing: 2, marginBottom: 24, textAlign: 'center' },
  card: {
    width: '100%',
    maxWidth: 300,
    alignSelf: 'center',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'rgba(245,166,35,0.3)',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  poster: { width: '100%', aspectRatio: 2 / 3, backgroundColor: colors.surface },
  posterFallback: { alignItems: 'center', justifyContent: 'center' },
  info: { padding: 16 },
  title: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 1, color: colors.accent2 },
  meta: { fontSize: 12, color: colors.muted, marginTop: 3, fontFamily: fonts.body },
  desc: { fontSize: 12, color: 'rgba(255,255,255,0.45)', marginTop: 8, lineHeight: 18, fontFamily: fonts.body },
});
