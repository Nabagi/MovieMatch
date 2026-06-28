import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { ScreenScroll } from '../components/ScreenScroll';
import { GradientText, PrimaryButton } from '../ui';
import { colors, fonts } from '../theme';
import { useStore } from '../store';

export function RankScreen() {
  const list = useStore((s) => s.myRanking);
  const title = useStore((s) => s.rankTitle);
  const sub = useStore((s) => s.rankSub);
  const moveRank = useStore((s) => s.moveRank);
  const submitRanking = useStore((s) => s.submitRanking);

  return (
    <ScreenScroll center={false}>
      <View style={{ alignItems: 'center', width: '100%' }}>
        <GradientText style={styles.title} gradient={['#7c3aed', '#a78bfa']}>
          {title}
        </GradientText>
        <Text style={styles.sub}>{sub.toUpperCase()}</Text>

        <View style={{ width: '100%', gap: 8, marginBottom: 20 }}>
          {list.map((m, i) => (
            <View key={m.id} style={styles.item}>
              <Text style={styles.num}>{i + 1}</Text>
              {m.poster ? (
                <Image source={{ uri: m.poster }} style={styles.poster} contentFit="cover" />
              ) : (
                <View style={[styles.poster, styles.posterFallback]}>
                  <Text style={{ fontSize: 18 }}>{m.emoji}</Text>
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {m.title}
                </Text>
                <Text style={styles.meta}>
                  ⭐ {m.rating} · {m.year}
                </Text>
              </View>
              <View style={{ gap: 3 }}>
                <Pressable
                  style={[styles.arr, i === 0 && styles.arrDisabled]}
                  disabled={i === 0}
                  onPress={() => moveRank(i, -1)}
                >
                  <Text style={styles.arrText}>▲</Text>
                </Pressable>
                <Pressable
                  style={[styles.arr, i === list.length - 1 && styles.arrDisabled]}
                  disabled={i === list.length - 1}
                  onPress={() => moveRank(i, 1)}
                >
                  <Text style={styles.arrText}>▼</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        <PrimaryButton title="Submit My Ranking ✓" onPress={submitRanking} />
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 42, letterSpacing: 3, marginBottom: 4, textAlign: 'center' },
  sub: { fontSize: 11, color: colors.muted, letterSpacing: 2, marginBottom: 20, textAlign: 'center' },
  item: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  num: { fontFamily: fonts.display, fontSize: 22, color: colors.accent2, width: 24, textAlign: 'center' },
  poster: { width: 38, height: 54, borderRadius: 6, backgroundColor: colors.surface },
  posterFallback: { alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.5, color: colors.text },
  meta: { fontSize: 11, color: colors.muted, marginTop: 1, fontFamily: fonts.body },
  arr: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    width: 30,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrDisabled: { opacity: 0.2 },
  arrText: { fontSize: 11, color: colors.text },
});
