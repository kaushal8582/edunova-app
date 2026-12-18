import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createAnnotation, listAnnotations } from '@/api/annotations';
import {
  listBookChapters,
  openBook,
  openChapter,
  upsertReadingProgress,
  type ViewerChapter,
} from '@/api/books';
import { ApiError, resolveMediaUrl } from '@/api/client';
import {
  PdfViewer,
  type ReaderSelectionAction,
  type SavedHighlight,
} from '@/components/reader/PdfViewer';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Spacing } from '@/constants/theme';

export default function BookReaderScreen() {
  const { bookId, chapterId, title } = useLocalSearchParams<{
    bookId: string;
    chapterId?: string;
    title?: string;
  }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [headerTitle, setHeaderTitle] = useState(title || 'Reading');
  const [chapters, setChapters] = useState<ViewerChapter[]>([]);
  const [bookVersionId, setBookVersionId] = useState<string | null>(null);
  const [savedHighlights, setSavedHighlights] = useState<SavedHighlight[]>([]);
  const lastSavedPageRef = useRef(0);

  const chapterIndex = useMemo(() => {
    if (!chapterId) return -1;
    return chapters.findIndex((c) => c.id === chapterId);
  }, [chapterId, chapters]);

  const prevChapter = chapterIndex > 0 ? chapters[chapterIndex - 1] : null;
  const nextChapter =
    chapterIndex >= 0 && chapterIndex < chapters.length - 1
      ? chapters[chapterIndex + 1]
      : null;

  const load = useCallback(async () => {
    if (!bookId) return;
    setLoading(true);
    setPdfUrl(null);
    try {
      const [chRes, annRes] = await Promise.all([
        listBookChapters(bookId).catch(() => ({ chapters: [] as ViewerChapter[] })),
        listAnnotations(bookId).catch(() => ({ annotations: [] })),
      ]);
      setChapters(chRes.chapters);

      const marks: SavedHighlight[] = annRes.annotations
        .filter((a) => {
          if (a.format !== 'PDF') return false;
          if (chapterId && a.chapterId && a.chapterId !== chapterId) return false;
          return Array.isArray(a.anchor?.rectangles) && a.anchor.rectangles!.length > 0;
        })
        .map((a) => ({
          page: a.anchor.page || 1,
          color: a.color,
          rectangles: a.anchor.rectangles || [],
        }));
      setSavedHighlights(marks);

      if (chapterId) {
        const opened = await openChapter(bookId, chapterId);
        const name =
          opened.chapter?.title ||
          chRes.chapters.find((c) => c.id === chapterId)?.title ||
          title ||
          'Chapter';
        setHeaderTitle(name);
        setBookVersionId(opened.book.currentVersionId ?? null);
        const absolute = resolveMediaUrl(opened.signedUrl);
        if (!absolute) throw new Error('Missing PDF URL');
        setPdfUrl(absolute);
      } else {
        const opened = await openBook(bookId, 'PDF');
        setHeaderTitle(opened.book?.title || title || 'Full book');
        setBookVersionId(opened.version?.id || opened.book.currentVersionId || null);
        const absolute = resolveMediaUrl(opened.signedUrl);
        if (!absolute) throw new Error('Missing PDF URL');
        setPdfUrl(absolute);
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Unable to open reader');
      router.back();
    } finally {
      setLoading(false);
    }
  }, [bookId, chapterId, title, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const goChapter = (ch: ViewerChapter) => {
    router.replace({
      pathname: '/book/[bookId]/reader',
      params: { bookId, chapterId: ch.id, title: ch.title },
    });
  };

  const saveProgress = useCallback(
    async (page: number, totalPages: number) => {
      if (!bookId || !bookVersionId || page < 1) return;
      if (page === lastSavedPageRef.current) return;
      lastSavedPageRef.current = page;

      let progressPercentage = totalPages > 0 ? Math.min(100, (page / totalPages) * 100) : 1;
      if (chapterId && chapters.length > 0 && chapterIndex >= 0) {
        // Chapter open: map chapter index into overall book progress
        progressPercentage = Math.min(
          100,
          ((chapterIndex + page / Math.max(totalPages, 1)) / chapters.length) * 100
        );
      }

      try {
        await upsertReadingProgress(bookId, {
          bookVersionId,
          format: 'PDF',
          progressPercentage: Math.round(progressPercentage * 10) / 10,
          position: { page },
        });
      } catch {
        // Non-blocking — don't interrupt reading
        lastSavedPageRef.current = 0;
      }
    },
    [bookId, bookVersionId, chapterId, chapterIndex, chapters.length]
  );

  const onReaderAction = useCallback(
    async (action: ReaderSelectionAction) => {
      if (action.type === 'copy') {
        toast.success('Copied');
        return;
      }
      if (action.type === 'askAi') {
        toast.info('Ask AI will connect next — quote saved for now.');
        return;
      }
      if (action.type === 'share') {
        try {
          await Share.share({ message: action.text });
        } catch {
          /* cancelled */
        }
        return;
      }
      if (action.type === 'selectAll') return;

      if (!bookId || !bookVersionId) {
        toast.error('Missing book version — reopen the reader.');
        return;
      }

      if (action.type === 'highlight' || action.type === 'note') {
        const rectangles = action.rectangles || [];
        try {
          await createAnnotation(bookId, {
            bookVersionId,
            chapterId: chapterId || undefined,
            format: 'PDF',
            selectedText: action.text,
            color: action.colorName,
            note: action.type === 'note' ? action.note || undefined : undefined,
            anchor: {
              page: action.page,
              rectangles: rectangles.length ? rectangles : undefined,
            },
          });
          if (rectangles.length) {
            setSavedHighlights((prev) => [
              ...prev,
              { page: action.page, color: action.colorName, rectangles },
            ]);
          }
          toast.success(action.type === 'note' ? 'Note saved' : 'Highlight saved');
        } catch (e) {
          toast.error(e instanceof ApiError ? e.message : 'Could not save annotation');
        }
      }
    },
    [bookId, bookVersionId, chapterId, toast]
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: true }} />

      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {headerTitle}
          </Text>
          {chapterId && chapterIndex >= 0 ? (
            <Text style={styles.headerMeta}>
              Chapter {chapters[chapterIndex]?.chapterNumber ?? chapterIndex + 1} of{' '}
              {chapters.length}
            </Text>
          ) : (
            <Text style={styles.headerMeta}>Full book</Text>
          )}
        </View>

        <View style={styles.headerSide}>
          {prevChapter ? (
            <Pressable
              onPress={() => goChapter(prevChapter)}
              hitSlop={10}
              style={styles.navChip}>
              <Text style={styles.navChipText}>‹ Prev</Text>
            </Pressable>
          ) : (
            <View style={{ width: 52 }} />
          )}
        </View>
      </View>

      <View style={styles.body}>
        {loading || !pdfUrl ? (
          <View style={styles.center}>
            <ActivityIndicator color={Lumina.primary} size="large" />
            <Text style={styles.loadingText}>Preparing reader…</Text>
          </View>
        ) : (
          <PdfViewer
            uri={pdfUrl}
            initialHighlights={savedHighlights}
            onError={(message) => toast.error(message)}
            onAction={onReaderAction}
            onProgress={({ page, totalPages }) => {
              void saveProgress(page, totalPages);
            }}
          />
        )}
      </View>

      {chapterId && (prevChapter || nextChapter) ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <Pressable
            style={[styles.footerBtn, !prevChapter && styles.footerBtnDisabled]}
            disabled={!prevChapter}
            onPress={() => prevChapter && goChapter(prevChapter)}>
            <Text style={styles.footerBtnText}>‹ Previous</Text>
          </Pressable>
          <Pressable
            style={[styles.footerBtn, !nextChapter && styles.footerBtnDisabled]}
            disabled={!nextChapter}
            onPress={() => nextChapter && goChapter(nextChapter)}>
            <Text style={styles.footerBtnText}>Next ›</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Lumina.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Lumina.outline,
    backgroundColor: Lumina.surfaceLowest,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Lumina.primaryContainerAlt,
  },
  backArrow: {
    color: Lumina.primary,
    fontSize: 28,
    fontWeight: '700',
    marginTop: -2,
  },
  headerCenter: { flex: 1, minWidth: 0 },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  headerMeta: {
    marginTop: 2,
    fontSize: 11,
    color: Lumina.textMuted,
    fontWeight: '600',
  },
  headerSide: { minWidth: 52, alignItems: 'flex-end' },
  navChip: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  navChipText: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  body: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: { color: Lumina.textMuted, fontSize: 13 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.three,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Lumina.outline,
    backgroundColor: Lumina.surfaceLowest,
  },
  footerBtn: {
    flex: 1,
    backgroundColor: Lumina.primaryContainerAlt,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  footerBtnDisabled: { opacity: 0.35 },
  footerBtnText: {
    color: Lumina.primary,
    fontWeight: '800',
  },
});
