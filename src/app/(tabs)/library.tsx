import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  listAllProgress,
  listBooks,
  listCategories,
  listRecentProgress,
  type BookCategory,
  type ReadingProgress,
  type ViewerBook,
} from '@/api/books';
import { ApiError } from '@/api/client';
import { AppIcon, IconButton } from '@/components/ui/AppIcon';
import { useToast } from '@/components/ui/Toast';
import { CoverPlaceholder, ProgressBar, Screen, SectionHeader } from '@/components/ui/Screen';
import { Lumina, Radius, Spacing } from '@/constants/theme';

type ShelfFilter = 'all' | 'downloaded' | string;

const GRID_COLUMNS = 3;
const GRID_GAP = 10;

export default function LibraryScreen() {
  const toast = useToast();
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [books, setBooks] = useState<ViewerBook[]>([]);
  const [categories, setCategories] = useState<BookCategory[]>([]);
  const [progressByBook, setProgressByBook] = useState<Record<string, ReadingProgress>>({});
  const [recent, setRecent] = useState<ReadingProgress[]>([]);
  const [filter, setFilter] = useState<ShelfFilter>('all');
  const [subject, setSubject] = useState<string | null>(null);

  const tileWidth = Math.floor(
    (Math.min(width, 800) - Spacing.three * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Load full catalogue (search is client-side) so Jump Back In still finds the book
      const [bookData, cats, progress, recentData] = await Promise.all([
        listBooks({ limit: 100 }),
        listCategories().catch(() => ({ categories: [] as BookCategory[] })),
        listAllProgress().catch(() => ({ items: [] as ReadingProgress[] })),
        listRecentProgress().catch(() => ({ items: [] as ReadingProgress[] })),
      ]);
      setBooks(bookData.items);
      setCategories(cats.categories.filter((c) => c.status === 'ACTIVE'));
      const map: Record<string, ReadingProgress> = {};
      for (const p of progress.items) map[p.bookId] = p;
      // Prefer /recent order; fall back to progress map if recent is empty
      for (const p of recentData.items) map[p.bookId] = p;
      setProgressByBook(map);
      setRecent(recentData.items.length ? recentData.items : progress.items);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to load library');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const subjects = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of books) {
      for (const s of b.subjects.length ? b.subjects : ['General']) {
        counts.set(s, (counts.get(s) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [books]);

  const filtered = useMemo(() => {
    let list = books;
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.authors.some((a) => a.toLowerCase().includes(q)) ||
          b.subjects.some((s) => s.toLowerCase().includes(q))
      );
    }
    if (filter === 'downloaded') {
      list = list.filter((b) => progressByBook[b.id]);
    } else if (filter !== 'all' && filter.startsWith('cat:')) {
      const id = filter.slice(4);
      list = list.filter((b) => b.categoryIds.includes(id));
    }
    if (subject) {
      list = list.filter((b) => b.subjects.includes(subject) || (!b.subjects.length && subject === 'General'));
    }
    return list;
  }, [books, filter, progressByBook, search, subject]);

  // Most recently read progress row (API already sorts by lastReadAt desc)
  const jumpProgress = useMemo(() => {
    if (recent[0]) return recent[0];
    const rows = Object.values(progressByBook);
    if (!rows.length) return null;
    return [...rows].sort(
      (a, b) => new Date(b.lastReadAt).getTime() - new Date(a.lastReadAt).getTime()
    )[0];
  }, [recent, progressByBook]);

  const jump = jumpProgress ? books.find((b) => b.id === jumpProgress.bookId) ?? null : null;

  return (
    <Screen title="Library" compact>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <AppIcon name="search" size={16} color={Lumina.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search books, notes, NCERT…"
            placeholderTextColor={Lumina.textMuted}
            style={styles.search}
          />
          {search ? (
            <IconButton name="close" label="Clear search" variant="plain" size={24} onPress={() => setSearch('')} />
          ) : null}
        </View>
        <IconButton
          name="filter"
          label="Filters"
          size={38}
          onPress={() => toast.info('Advanced filters coming soon.')}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={`All (${books.length})`} active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip
          label={`In progress (${Object.keys(progressByBook).length})`}
          active={filter === 'downloaded'}
          onPress={() => setFilter('downloaded')}
        />
        {categories.slice(0, 4).map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            active={filter === `cat:${c.id}`}
            onPress={() => setFilter(`cat:${c.id}`)}
          />
        ))}
      </ScrollView>

      {jump && jumpProgress ? (
        <Pressable style={styles.jumpCard} onPress={() => router.push(`/book/${jump.id}`)}>
          <CoverPlaceholder title={jump.title} size={40} coverUrl={jump.cover?.url} />
          <View style={styles.jumpBody}>
            <Text style={styles.jumpEyebrow}>JUMP BACK IN</Text>
            <Text style={styles.bookTitle} numberOfLines={1}>
              {jump.title}
            </Text>
            <View style={styles.jumpProgressRow}>
              <View style={{ flex: 1 }}>
                <ProgressBar value={jumpProgress.progressPercentage} />
              </View>
              <Text style={styles.muted}>
                p.{jumpProgress.position.page ?? '—'} · {Math.round(jumpProgress.progressPercentage)}%
              </Text>
            </View>
          </View>
          <IconButton
            name="sparkles"
            label="AI Copilot"
            size={32}
            onPress={() => toast.info('AI Copilot coming soon.')}
          />
          <IconButton
            name="play"
            label="Resume reading"
            variant="primary"
            size={36}
            onPress={() => router.push(`/book/${jump.id}`)}
          />
        </Pressable>
      ) : null}

      {subjects.length > 1 ? (
        <>
          <SectionHeader title="Subjects" compact />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="All" active={!subject} onPress={() => setSubject(null)} />
            {subjects.map(([name, count]) => (
              <Chip
                key={name}
                label={`${name} (${count})`}
                active={subject === name}
                onPress={() => setSubject(name)}
              />
            ))}
          </ScrollView>
        </>
      ) : null}

      <SectionHeader title={`Books · ${filtered.length}`} compact />

      {loading ? (
        <ActivityIndicator color={Lumina.primary} style={{ marginTop: 20 }} />
      ) : !filtered.length ? (
        <View style={styles.empty}>
          <AppIcon name="book" size={26} color={Lumina.textMuted} />
          <Text style={styles.bookTitle}>No books found</Text>
          <Text style={styles.muted}>Publish books from Admin to fill this shelf.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {filtered.map((book) => {
            const progress = progressByBook[book.id];
            return (
              <Pressable
                key={book.id}
                style={[styles.tile, { width: tileWidth }]}
                onPress={() => router.push(`/book/${book.id}`)}>
                <View>
                  <CoverPlaceholder title={book.title} size={tileWidth} coverUrl={book.cover?.url} />
                  {progress ? (
                    <View style={styles.tileBadge}>
                      <Text style={styles.tileBadgeText}>{Math.round(progress.progressPercentage)}%</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.tileTitle} numberOfLines={2}>
                  {book.title}
                </Text>
                <Text style={styles.tileMeta} numberOfLines={1}>
                  {book.authors.join(', ') || book.subjects[0] || book.accessType}
                </Text>
                {progress ? <ProgressBar value={progress.progressPercentage} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    paddingHorizontal: 10,
    height: 38,
  },
  search: {
    flex: 1,
    color: Lumina.text,
    fontSize: 13,
    paddingVertical: 0,
  },
  chips: { gap: 6, paddingVertical: 1 },
  chip: {
    backgroundColor: Lumina.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  chipActive: {
    backgroundColor: Lumina.primary,
  },
  chipText: {
    color: Lumina.textSecondary,
    fontWeight: '700',
    fontSize: 11,
  },
  chipTextActive: {
    color: Lumina.onPrimary,
  },
  jumpCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  jumpBody: {
    flex: 1,
    gap: 3,
  },
  jumpEyebrow: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: Lumina.primary,
  },
  jumpProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  tile: {
    gap: 4,
  },
  tileBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: Lumina.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tileBadgeText: {
    color: Lumina.onPrimary,
    fontSize: 9,
    fontWeight: '800',
  },
  tileTitle: {
    fontWeight: '800',
    color: Lumina.text,
    fontSize: 12,
    lineHeight: 15,
  },
  tileMeta: {
    color: Lumina.textMuted,
    fontSize: 10,
  },
  empty: {
    backgroundColor: Lumina.surfaceLow,
    borderRadius: Radius.md,
    padding: Spacing.three,
    alignItems: 'center',
    gap: 4,
  },
});
