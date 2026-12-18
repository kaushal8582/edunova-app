import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  formatDurationMs,
  getQuizSetLeaderboard,
  type LeaderboardEntry,
} from '@/api/quiz';
import { AppIcon, IconButton } from '@/components/ui/AppIcon';
import { Screen } from '@/components/ui/Screen';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius } from '@/constants/theme';

export default function QuizLeaderboardScreen() {
  const { setId } = useLocalSearchParams<{ setId: string }>();
  const toast = useToast();
  const [items, setItems] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!setId) return;
    getQuizSetLeaderboard(setId)
      .then((res) => setItems(res.items ?? []))
      .catch((e) =>
        toast.show({
          type: 'error',
          message: e instanceof Error ? e.message : 'Failed to load leaderboard',
        })
      )
      .finally(() => setLoading(false));
  }, [setId, toast]);

  return (
    <Screen
      title="Leaderboard"
      right={<IconButton name="back" label="Back" onPress={() => router.back()} />}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyCard}>
          <AppIcon name="sparkles" size={28} color={Lumina.primary} />
          <Text style={styles.emptyText}>No submitted attempts yet.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
          {items.map((row) => (
            <View key={`${row.rank}-${row.studentId}`} style={styles.row}>
              <View style={[styles.rankBadge, row.rank <= 3 && styles.rankTop]}>
                <Text style={[styles.rankText, row.rank <= 3 && { color: Lumina.onPrimary }]}>
                  #{row.rank}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {row.studentName}
                </Text>
                <Text style={styles.meta}>
                  Accuracy {row.accuracy}% • {formatDurationMs(row.totalTimeSpentMs)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.score}>
                  {row.obtainedMarks}/{row.totalMarks}
                </Text>
                <Text style={styles.pct}>{row.percentage}%</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  emptyCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontSize: 14, color: Lumina.textSecondary },
  list: { gap: 10, paddingBottom: 40 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 12,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Lumina.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankTop: { backgroundColor: Lumina.primary },
  rankText: { fontSize: 12, fontWeight: '800', color: Lumina.textSecondary },
  name: { fontSize: 14, fontWeight: '700', color: Lumina.textStrong },
  meta: { fontSize: 11, color: Lumina.textMuted, marginTop: 2 },
  score: { fontSize: 15, fontWeight: '800', color: Lumina.primary },
  pct: { fontSize: 11, color: Lumina.textMuted },
});
