import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getBook,
  listBookChapters,
  type ViewerBook,
  type ViewerChapter,
} from '@/api/books';
import { ApiError } from '@/api/client';
import { useToast } from '@/components/ui/Toast';
import { CoverPlaceholder } from '@/components/ui/Screen';
import { Lumina, Radius, Spacing } from '@/constants/theme';

export default function BookDetailScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [book, setBook] = useState<ViewerBook | null>(null);
  const [chapters, setChapters] = useState<ViewerChapter[]>([]);
  const [chapterCount, setChapterCount] = useState(0);
  const [accessAllowed, setAccessAllowed] = useState(true);

  const load = useCallback(async () => {
    if (!bookId) return;
    setLoading(true);
    try {
      const [detail, ch] = await Promise.all([
        getBook(bookId),
        listBookChapters(bookId).catch(() => ({ chapters: [] as ViewerChapter[] })),
      ]);
      setBook(detail.book);
      setChapterCount(detail.chapterCount);
      setAccessAllowed(detail.access.allowed);
      setChapters(ch.chapters);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to load book');
    } finally {
      setLoading(false);
    }
  }, [bookId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openReader = (params?: { chapterId?: string; title?: string }) => {
    if (!bookId) return;
    if (!accessAllowed) {
      toast.error('You do not have access to this book.');
      return;
    }
    router.push({
      pathname: '/book/[bookId]/reader',
      params: {
        bookId,
        ...(params?.chapterId ? { chapterId: params.chapterId } : {}),
        ...(params?.title ? { title: params.title } : { title: book?.title }),
      },
    });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
      </View>

      {loading || !book ? (
        <ActivityIndicator color={Lumina.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: Spacing.four,
            paddingBottom: insets.bottom + 40,
            gap: 14,
          }}>
          <View style={styles.hero}>
            <CoverPlaceholder title={book.title} size={88} coverUrl={book.cover?.url} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.title}>{book.title}</Text>
              {book.subtitle ? <Text style={styles.sub}>{book.subtitle}</Text> : null}
              <Text style={styles.meta}>
                {book.authors.join(', ') || 'Unknown author'} · {book.accessType}
              </Text>
              <Text style={styles.meta}>
                {chapterCount || chapters.length} chapters · {book.language.toUpperCase()}
              </Text>
            </View>
          </View>

          {book.description ? <Text style={styles.body}>{book.description}</Text> : null}

          <Pressable
            style={[styles.openBtn, !accessAllowed && { opacity: 0.6 }]}
            onPress={() => openReader({ title: book.title })}>
            <Text style={styles.openBtnText}>
              {accessAllowed ? 'Read full book' : 'Access restricted'}
            </Text>
          </Pressable>
          <Text style={styles.hint}>
            Opens in Shikvya reader — select text in-app. Highlights & notes come next.
          </Text>

          <Text style={styles.section}>Chapters</Text>
          {!chapters.length ? (
            <Text style={styles.meta}>No approved chapters yet.</Text>
          ) : (
            chapters.map((ch) => (
              <Pressable
                key={ch.id}
                style={styles.chapterRow}
                onPress={() => openReader({ chapterId: ch.id, title: ch.title })}>
                <Text style={styles.chapterNum}>{ch.chapterNumber}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.chapterTitle}>{ch.title}</Text>
                  <Text style={styles.meta}>Open in reader</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Lumina.background },
  topBar: {
    paddingHorizontal: Spacing.four,
    marginBottom: 4,
  },
  back: { alignSelf: 'flex-start' },
  backText: {
    color: Lumina.primary,
    fontWeight: '800',
    fontSize: 16,
  },
  hero: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.lg,
    padding: Spacing.three,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Lumina.text,
  },
  sub: {
    color: Lumina.textSecondary,
    fontSize: 13,
  },
  meta: {
    color: Lumina.textMuted,
    fontSize: 12,
  },
  body: {
    color: Lumina.textSecondary,
    lineHeight: 20,
  },
  openBtn: {
    backgroundColor: Lumina.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  openBtnText: {
    color: Lumina.onPrimary,
    fontWeight: '800',
  },
  hint: {
    color: Lumina.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  section: {
    marginTop: 8,
    fontWeight: '800',
    fontSize: 16,
    color: Lumina.text,
  },
  chapterRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    padding: 12,
  },
  chapterNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    overflow: 'hidden',
    backgroundColor: Lumina.primaryContainerAlt,
    color: Lumina.primary,
    fontWeight: '800',
    lineHeight: 28,
  },
  chapterTitle: {
    fontWeight: '700',
    color: Lumina.text,
  },
  chevron: {
    color: Lumina.textMuted,
    fontSize: 22,
  },
});
