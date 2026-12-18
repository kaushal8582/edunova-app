import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, resolveMediaUrl } from '@/api/client';
import {
  formatFileSize,
  getPyqDetail,
  getPyqDownloadUrl,
  getPyqViewUrl,
  type StudentPyqPaper,
} from '@/api/pyq';
import { PdfViewer } from '@/components/reader/PdfViewer';
import { IconButton } from '@/components/ui/AppIcon';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius, Spacing } from '@/constants/theme';

export default function PyqPaperViewerScreen() {
  const { paperId } = useLocalSearchParams<{ paperId: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [paper, setPaper] = useState<StudentPyqPaper | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [pageInfo, setPageInfo] = useState<{ page: number; totalPages: number } | null>(null);

  const load = useCallback(async () => {
    if (!paperId) return;
    setLoading(true);
    setErrorMsg(null);
    setPdfUrl(null);
    try {
      const [detail, viewRes] = await Promise.all([
        getPyqDetail(paperId),
        getPyqViewUrl(paperId),
      ]);
      setPaper(detail);
      const resolved = resolveMediaUrl(viewRes.url);
      if (!resolved) setErrorMsg('PDF URL is currently unavailable.');
      else setPdfUrl(resolved);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Unable to open this question paper';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [paperId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDownload() {
    if (!paperId) return;
    setDownloading(true);
    try {
      const res = await getPyqDownloadUrl(paperId);
      const resolved = resolveMediaUrl(res.url);
      if (!resolved) {
        toast.error('Download URL unavailable');
        return;
      }
      if (Platform.OS === 'web') await Linking.openURL(resolved);
      else await WebBrowser.openBrowserAsync(resolved);
      toast.success(`Downloading ${res.fileName}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to download PDF');
    } finally {
      setDownloading(false);
    }
  }

  const subtitleParts = [
    paper?.authority?.shortName,
    paper?.subject?.name,
    paper?.paperYear ? String(paper.paperYear) : null,
    formatFileSize(paper?.originalFile?.fileSize) || null,
  ].filter(Boolean);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <IconButton name="back" label="Back" size={34} onPress={() => router.back()} />

        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {paper?.title || 'Question Paper'}
          </Text>
          {subtitleParts.length ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitleParts.join(' · ')}
            </Text>
          ) : null}
        </View>

        {pageInfo ? (
          <View style={styles.pagePill}>
            <Text style={styles.pagePillText}>
              {pageInfo.page}/{pageInfo.totalPages}
            </Text>
          </View>
        ) : null}

        <IconButton
          name="download"
          label="Download PDF"
          variant="primary"
          size={34}
          loading={downloading}
          disabled={loading || Boolean(errorMsg)}
          onPress={() => void handleDownload()}
        />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={Lumina.primary} size="large" />
          <Text style={styles.mutedText}>Opening original PDF…</Text>
        </View>
      ) : errorMsg || !pdfUrl ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Could not load PDF</Text>
          <Text style={styles.errorText}>
            {errorMsg || 'The secure PDF link may have expired. Tap retry for a fresh link.'}
          </Text>
          <IconButton name="refresh" label="Retry" variant="primary" size={42} onPress={() => void load()} />
        </View>
      ) : (
        <View style={styles.viewerWrap}>
          <PdfViewer
            uri={pdfUrl}
            onProgress={(info) => setPageInfo(info)}
            onError={(msg) => {
              setErrorMsg(
                msg || 'PDF link expired or failed to load. Tap Retry for a fresh secure link.'
              );
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Lumina.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    backgroundColor: Lumina.surfaceLowest,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Lumina.outline,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Lumina.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 18,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  subtitle: {
    fontSize: 11,
    color: Lumina.textSecondary,
    marginTop: 1,
  },
  pagePill: {
    backgroundColor: Lumina.surfaceLow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pagePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Lumina.textStrong,
  },
  downloadBtn: {
    backgroundColor: Lumina.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  downloadBtnDisabled: {
    opacity: 0.5,
  },
  downloadBtnText: {
    color: Lumina.onPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  viewerWrap: {
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: 10,
  },
  mutedText: {
    fontSize: 13,
    color: Lumina.textMuted,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  errorText: {
    fontSize: 13,
    color: Lumina.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 4,
    backgroundColor: Lumina.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  retryBtnText: {
    color: Lumina.onPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
});
