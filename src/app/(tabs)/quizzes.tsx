import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  formatDurationMs,
  listStudentQuizSets,
  type QuizAvailabilityStatus,
  type StudentQuizSetItem,
} from '@/api/quiz';
import { AppIcon } from '@/components/ui/AppIcon';
import { Screen } from '@/components/ui/Screen';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius, Spacing } from '@/constants/theme';

type FilterTab = 'ALL' | QuizAvailabilityStatus;

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'LIVE', label: 'Live' },
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'COMPLETED', label: 'Completed' },
];

function statusStyle(status: QuizAvailabilityStatus) {
  switch (status) {
    case 'LIVE':
      return { bg: '#dcfce7', text: '#166534', label: 'LIVE' };
    case 'UPCOMING':
      return { bg: '#fef3c7', text: '#92400e', label: 'UPCOMING' };
    case 'COMPLETED':
      return { bg: Lumina.surfaceHigh, text: Lumina.textSecondary, label: 'COMPLETED' };
  }
}

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function QuizzesScreen() {
  const toast = useToast();
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<StudentQuizSetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await listStudentQuizSets({
          availability: filter === 'ALL' ? undefined : filter,
          search: search.trim() || undefined,
          limit: 50,
        });
        setItems(res.items ?? []);
      } catch (e) {
        toast.show({
          type: 'error',
          message: e instanceof Error ? e.message : 'Failed to load quizzes',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter, search, toast]
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  return (
    <Screen title="Quizzes" scroll={false} compact>
      <View style={styles.searchWrap}>
        <AppIcon name="search" size={16} color={Lumina.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => void load(false)}
          placeholder="Search quiz sets..."
          placeholderTextColor={Lumina.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <AppIcon name="close" size={16} color={Lumina.textMuted} />
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabsRow}>
        {FILTER_TABS.map((t) => {
          const active = filter === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setFilter(t.key)}
              style={[styles.tabPill, active && styles.tabPillActive]}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={Lumina.primary}
            />
          }>
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <AppIcon name="doc" size={32} color={Lumina.primary} />
              <Text style={styles.emptyTitle}>No quiz sets available</Text>
              <Text style={styles.emptySub}>
                {filter === 'ALL'
                  ? 'Published quiz sets from your courses will appear here.'
                  : `No ${filter.toLowerCase()} quiz sets right now.`}
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const badge = statusStyle(item.availabilityStatus);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(`/quiz/${item.id}`)}
                  style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
                  <View style={styles.cardTop}>
                    <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusText, { color: badge.text }]}>{badge.label}</Text>
                    </View>
                    <Text style={styles.diffText}>{item.difficulty}</Text>
                  </View>

                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>

                  <View style={styles.metaRow}>
                    {item.isMixedSubjects || (item.subjects && item.subjects.length > 1) ? (
                      <View style={styles.metaChip}>
                        <AppIcon name="book" size={12} color={Lumina.primary} />
                        <Text style={styles.metaChipText} numberOfLines={1}>
                          {(item.subjects || []).length
                            ? `Mixed: ${(item.subjects || [])
                                .map((s) => s.name)
                                .filter(Boolean)
                                .join(', ')}`
                            : 'Mixed'}
                        </Text>
                      </View>
                    ) : item.subject?.name ? (
                      <View style={styles.metaChip}>
                        <AppIcon name="book" size={12} color={Lumina.primary} />
                        <Text style={styles.metaChipText} numberOfLines={1}>
                          {item.subject.name}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.metaChip}>
                      <AppIcon name="doc" size={12} color={Lumina.textSecondary} />
                      <Text style={styles.metaChipText}>{item.totalQuestions} Qs</Text>
                    </View>
                    <View style={styles.metaChip}>
                      <AppIcon name="sparkles" size={12} color={Lumina.textSecondary} />
                      <Text style={styles.metaChipText}>{item.totalMarks} Marks</Text>
                    </View>
                  </View>

                  <View style={styles.windowRow}>
                    <AppIcon name="calendar" size={12} color={Lumina.textMuted} />
                    <Text style={styles.windowText}>
                      {formatDateTime(item.startAt)} → {formatDateTime(item.endAt)}
                    </Text>
                  </View>

                  {item.hasJoined ? (
                    <View style={styles.joinedRow}>
                      <AppIcon name="check" size={12} color={Lumina.success} />
                      <Text style={styles.joinedText}>Joined</Text>
                      {item.availabilityStatus === 'UPCOMING' ? (
                        <Text style={styles.joinedSub}> · reminder 5 min before start</Text>
                      ) : null}
                    </View>
                  ) : item.canJoin ? (
                    <View style={styles.joinedRow}>
                      <AppIcon name="personAdd" size={12} color={Lumina.primary} />
                      <Text style={styles.joinHint}>
                        {item.availabilityStatus === 'UPCOMING' ? 'Tap to join' : 'Join then start'}
                      </Text>
                    </View>
                  ) : null}

                  {item.availabilityStatus === 'LIVE' && item.remainingAvailabilityMs > 0 ? (
                    <View style={styles.liveFooter}>
                      <Text style={styles.liveCountdown}>
                        Closes in {formatDurationMs(item.remainingAvailabilityMs)}
                      </Text>
                      <View style={styles.openBtn}>
                        <Text style={styles.openBtnText}>
                          {item.canStart ? 'Start' : item.hasJoined ? 'Open' : 'Join'}
                        </Text>
                        <AppIcon name="chevronRight" size={12} color={Lumina.onPrimary} />
                      </View>
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Lumina.textStrong,
  },
  tabsScroll: {
    maxHeight: 40,
    marginBottom: 10,
  },
  tabsRow: {
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Lumina.surfaceLowest,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
  },
  tabPillActive: {
    backgroundColor: Lumina.primary,
    borderColor: Lumina.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: Lumina.textSecondary,
  },
  tabTextActive: {
    color: Lumina.onPrimary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    gap: 12,
    paddingBottom: 96,
  },
  emptyCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: Spacing.four,
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  emptySub: {
    fontSize: 13,
    color: Lumina.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 14,
    gap: 8,
  },
  cardPressed: {
    opacity: 0.9,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  diffText: {
    fontSize: 11,
    fontWeight: '700',
    color: Lumina.textMuted,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Lumina.surfaceLow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: Lumina.textSecondary,
  },
  windowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  windowText: {
    fontSize: 11,
    color: Lumina.textMuted,
  },
  joinedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  joinedText: {
    fontSize: 11,
    fontWeight: '700',
    color: Lumina.success,
  },
  joinedSub: {
    fontSize: 11,
    color: Lumina.textMuted,
  },
  joinHint: {
    fontSize: 11,
    fontWeight: '700',
    color: Lumina.primary,
  },
  liveFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Lumina.surface,
  },
  liveCountdown: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Lumina.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  openBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Lumina.onPrimary,
  },
});
