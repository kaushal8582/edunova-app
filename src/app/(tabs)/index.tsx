import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  listBooks,
  listRecentProgress,
  type ReadingProgress,
  type ViewerBook,
} from '@/api/books';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { IconButton } from '@/components/ui/AppIcon';
import { useToast } from '@/components/ui/Toast';
import { CoverPlaceholder, ProgressBar, Screen, SectionHeader } from '@/components/ui/Screen';
import { Lumina, Radius } from '@/constants/theme';

function greetingForHour(h: number) {
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatRelative(iso?: string) {
  if (!iso) return 'Not opened yet';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export default function HomeScreen() {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [booksById, setBooksById] = useState<Record<string, ViewerBook>>({});
  const [recent, setRecent] = useState<ReadingProgress[]>([]);
  const [featured, setFeatured] = useState<ViewerBook[]>([]);

  const name =
    user?.profile?.fullName?.split(' ')[0] ||
    user?.profile?.displayName ||
    user?.email?.split('@')[0] ||
    'Aspirant';

  const dateLabel = useMemo(() => {
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date());
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [catalogue, progress] = await Promise.all([
        listBooks({ limit: 40 }),
        listRecentProgress().catch(() => ({ items: [] as ReadingProgress[] })),
      ]);
      const map: Record<string, ViewerBook> = {};
      for (const b of catalogue.items) map[b.id] = b;
      setBooksById(map);
      setFeatured(catalogue.items.slice(0, 6));
      setRecent(progress.items);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to load home');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const continueItem = recent[0];
  const continueBook = continueItem ? booksById[continueItem.bookId] : null;
  const startBook = !continueBook ? featured[0] : null;

  return (
    <Screen title="Home" compact>
      <View style={styles.greetingRow}>
        <Text style={styles.dateLine} numberOfLines={1}>
          {greetingForHour(new Date().getHours())}, {name} · {dateLabel}
        </Text>
        <View style={styles.streak}>
          <Text style={styles.streakText}>🔥 12</Text>
        </View>
      </View>

      <View style={styles.goalCard}>
        <View style={styles.goalRing}>
          <Text style={styles.goalBolt}>⚡</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.goalTop}>
            <Text style={styles.goalTitle}>Daily goal</Text>
            <Text style={styles.goalHighlight}>45 / 60 min</Text>
          </View>
          <ProgressBar value={75} />
          <Text style={styles.goalHint}>15 min more to keep your streak</Text>
        </View>
      </View>

      <View style={styles.quickRow}>
        <QuickAction label="eBooks" emoji="📘" onPress={() => router.push('/(tabs)/library')} />
        <QuickAction label="PYQs" emoji="📄" onPress={() => router.push('/(tabs)/practice')} />
        <QuickAction label="Quizzes" emoji="❓" onPress={() => router.push('/(tabs)/quizzes')} />
      </View>

      <SectionHeader title="Jump Back In" compact />

      {loading ? (
        <ActivityIndicator color={Lumina.primary} />
      ) : continueBook && continueItem ? (
        <Pressable style={styles.resumeCard} onPress={() => router.push(`/book/${continueBook.id}`)}>
          <CoverPlaceholder title={continueBook.title} size={42} coverUrl={continueBook.cover?.url} />
          <View style={styles.resumeBody}>
            <Text style={styles.bookTitle} numberOfLines={1}>
              {continueBook.title}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              Page {continueItem.position.page ?? '—'} · {Math.round(continueItem.progressPercentage)}% ·{' '}
              {formatRelative(continueItem.lastReadAt)}
            </Text>
            <ProgressBar value={continueItem.progressPercentage} />
          </View>
          <IconButton
            name="play"
            label="Resume reading"
            variant="primary"
            size={34}
            onPress={() => router.push(`/book/${continueBook.id}`)}
          />
        </Pressable>
      ) : startBook ? (
        <Pressable style={styles.resumeCard} onPress={() => router.push(`/book/${startBook.id}`)}>
          <CoverPlaceholder title={startBook.title} size={42} coverUrl={startBook.cover?.url} />
          <View style={styles.resumeBody}>
            <Text style={styles.bookTitle} numberOfLines={1}>
              {startBook.title}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {startBook.authors.join(', ') || 'Published eBook'} · {startBook.accessType}
            </Text>
          </View>
          <IconButton
            name="play"
            label="Open book"
            variant="primary"
            size={34}
            onPress={() => router.push(`/book/${startBook.id}`)}
          />
        </Pressable>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.bookTitle}>No published books yet</Text>
          <Text style={styles.muted}>Publish a book from Admin to see it here.</Text>
        </View>
      )}

      <SectionHeader title="Recommended for You" compact />

      <View style={styles.attentionCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.attentionTitle} numberOfLines={1}>
            Needs attention · Chemical Bonding
          </Text>
          <Text style={styles.muted}>62% accuracy in recent sets</Text>
        </View>
        <IconButton
          name="chevronRight"
          label="Review Chemical Bonding"
          size={30}
          style={styles.reviewBtn}
          onPress={() => toast.info('Review flow coming soon.')}
        />
      </View>

      <Pressable style={styles.quizPromo} onPress={() => router.push('/(tabs)/quizzes')}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.quizTitle} numberOfLines={1}>
            Master Ionic & Covalent Bonds
          </Text>
          <Text style={styles.quizBody} numberOfLines={1}>
            10 questions · ★ +50 XP
          </Text>
        </View>
        <IconButton
          name="play"
          label="Start quiz"
          size={32}
          style={styles.startQuiz}
          onPress={() => router.push('/(tabs)/quizzes')}
        />
      </Pressable>

      {featured.length > 1 ? (
        <>
          <SectionHeader
            title="Fresh from Library"
            actionLabel="See all"
            onAction={() => router.push('/(tabs)/library')}
            compact
          />
          <View style={styles.listCard}>
            {featured.slice(1, 4).map((book, idx) => (
              <Pressable
                key={book.id}
                style={[styles.listRow, idx > 0 && styles.listRowDivider]}
                onPress={() => router.push(`/book/${book.id}`)}>
                <CoverPlaceholder title={book.title} size={30} coverUrl={book.cover?.url} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.bookTitle} numberOfLines={1}>
                    {book.title}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {book.authors.join(', ') || book.subjects.join(', ') || 'eBook'}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function QuickAction({
  label,
  emoji,
  onPress,
}: {
  label: string;
  emoji: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.quick} onPress={onPress}>
      <Text style={styles.quickEmoji}>{emoji}</Text>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateLine: {
    flex: 1,
    color: Lumina.textSecondary,
    fontWeight: '600',
    fontSize: 12,
  },
  streak: {
    backgroundColor: Lumina.warningContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  streakText: {
    color: '#b45309',
    fontWeight: '800',
    fontSize: 11,
  },
  goalCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  goalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalTitle: {
    fontWeight: '800',
    color: Lumina.text,
    fontSize: 13,
  },
  goalHighlight: {
    color: Lumina.primary,
    fontWeight: '800',
    fontSize: 12,
  },
  goalHint: {
    color: Lumina.textMuted,
    fontSize: 11,
  },
  goalRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: Lumina.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Lumina.primaryContainerAlt,
  },
  goalBolt: { fontSize: 14 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quick: {
    flex: 1,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2,
  },
  quickEmoji: { fontSize: 16 },
  quickLabel: { fontWeight: '700', color: Lumina.text, fontSize: 11 },
  resumeCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  resumeBody: {
    flex: 1,
    gap: 4,
  },
  bookTitle: {
    fontWeight: '800',
    color: Lumina.text,
    fontSize: 13,
  },
  muted: {
    color: Lumina.textMuted,
    fontSize: 11,
  },
  resumeBtn: {
    backgroundColor: Lumina.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  resumeBtnText: {
    color: Lumina.onPrimary,
    fontWeight: '800',
    fontSize: 11,
  },
  emptyCard: {
    backgroundColor: Lumina.surfaceLow,
    borderRadius: Radius.md,
    padding: 10,
    gap: 2,
  },
  attentionCard: {
    backgroundColor: Lumina.dangerContainer,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  attentionTitle: {
    color: Lumina.danger,
    fontWeight: '800',
    fontSize: 13,
  },
  reviewBtn: {
    backgroundColor: Lumina.surfaceLowest,
  },
  reviewBtnText: {
    color: Lumina.danger,
    fontWeight: '800',
    fontSize: 11,
  },
  quizPromo: {
    backgroundColor: Lumina.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quizTitle: {
    color: Lumina.onPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  quizBody: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
  },
  startQuiz: {
    backgroundColor: Lumina.surfaceLowest,
  },
  startQuizText: {
    color: Lumina.primary,
    fontWeight: '800',
    fontSize: 11,
  },
  listCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
  },
  listRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    paddingVertical: 8,
  },
  listRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Lumina.outline,
  },
  chevron: {
    fontSize: 18,
    color: Lumina.textMuted,
    fontWeight: '600',
  },
});
