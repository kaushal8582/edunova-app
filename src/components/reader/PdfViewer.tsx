import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Lumina, Radius, Spacing } from '@/constants/theme';

export type HighlightRect = { x: number; y: number; width: number; height: number };

export type SavedHighlight = {
  page: number;
  color: string;
  rectangles: HighlightRect[];
};

export type ReaderSelectionAction =
  | {
      type: 'highlight';
      text: string;
      color: string;
      colorName: string;
      page: number;
      rectangles: HighlightRect[];
    }
  | {
      type: 'note';
      text: string;
      page: number;
      note: string;
      colorName: string;
      rectangles: HighlightRect[];
    }
  | { type: 'askAi'; text: string; page: number }
  | { type: 'copy'; text: string }
  | { type: 'selectAll' }
  | { type: 'share'; text: string };

type Props = {
  uri: string;
  /** Persisted highlights to paint after PDF renders. */
  initialHighlights?: SavedHighlight[];
  onError?: (message: string) => void;
  onAction?: (action: ReaderSelectionAction) => void | Promise<void>;
  /** Fired when the visible page changes (for Jump Back In / resume). */
  onProgress?: (info: { page: number; totalPages: number }) => void;
};

export const HIGHLIGHT_COLOR_HEX: Record<string, string> = {
  green: '#86efac',
  purple: '#c4b5fd',
  blue: '#93c5fd',
  orange: '#fdba74',
  yellow: '#fde047',
  pink: '#f9a8d4',
};

const HIGHLIGHT_COLORS = [
  { name: 'green', hex: '#86efac' },
  { name: 'purple', hex: '#c4b5fd' },
  { name: 'blue', hex: '#93c5fd' },
  { name: 'orange', hex: '#fdba74' },
] as const;

function resolveHighlightColor(color: string): string {
  if (color.startsWith('#')) return color;
  return HIGHLIGHT_COLOR_HEX[color] || HIGHLIGHT_COLOR_HEX.green;
}

/** In-app PDF via PDF.js + custom selection toolbar. */
export function PdfViewer({
  uri,
  initialHighlights = [],
  onError,
  onAction,
  onProgress,
}: Props) {
  const webRef = useRef<WebView>(null);
  const onErrorRef = useRef(onError);
  const onActionRef = useRef(onAction);
  const onProgressRef = useRef(onProgress);
  const highlightsRef = useRef(initialHighlights);
  onErrorRef.current = onError;
  onActionRef.current = onAction;
  onProgressRef.current = onProgress;
  highlightsRef.current = initialHighlights;

  const [ready, setReady] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [pendingNote, setPendingNote] = useState<{
    text: string;
    page: number;
    rectangles: HighlightRect[];
  } | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreText, setMoreText] = useState('');
  /** Native-fetched PDF bytes as base64 — avoids R2 CORS failures inside WKWebView/PDF.js. */
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const html = useMemo(
    () => (pdfBase64 ? buildViewerHtmlFromData(pdfBase64) : null),
    [pdfBase64]
  );

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setViewerReady(false);
    setStatusNote(null);
    setPdfBase64(null);
    setDownloadError(null);

    if (!uri) return;

    void (async () => {
      try {
        const res = await fetch(uri);
        if (!res.ok) {
          const msg =
            res.status === 404
              ? 'PDF file is missing from storage. Re-upload the book PDF in Admin.'
              : `Failed to download PDF (${res.status})`;
          throw new Error(msg);
        }
        const buffer = await res.arrayBuffer();
        const b64 = arrayBufferToBase64(buffer);
        if (!cancelled) setPdfBase64(b64);
      } catch (e) {
        const msg =
          e instanceof Error ? e.message : 'Failed to download PDF';
        if (!cancelled) {
          setDownloadError(msg);
          onErrorRef.current?.(msg);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uri]);

  const injectHighlights = (marks: SavedHighlight[]) => {
    if (!marks.length) return;
    const payload = JSON.stringify(
      marks.map((m) => ({
        page: m.page,
        color: resolveHighlightColor(m.color),
        rectangles: m.rectangles || [],
      }))
    );
    webRef.current?.injectJavaScript(
      `window.__restoreHighlights && window.__restoreHighlights(${payload}); true;`
    );
  };

  useEffect(() => {
    if (!viewerReady) return;
    injectHighlights(highlightsRef.current);
  }, [viewerReady, initialHighlights]);

  const paintLocalHighlight = (color: string, page: number, rectangles: HighlightRect[]) => {
    const payload = JSON.stringify([{ page, color: resolveHighlightColor(color), rectangles }]);
    webRef.current?.injectJavaScript(
      `window.__restoreHighlights && window.__restoreHighlights(${payload}); true;`
    );
  };

  const handleMessage = async (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as Record<string, unknown>;
      const type = String(msg.type || '');

      if (type === 'error' && typeof msg.message === 'string') {
        onErrorRef.current?.(msg.message);
        return;
      }

      if (type === 'ready') {
        setViewerReady(true);
        const chars = Number(msg.selectableChars || 0);
        const totalPages = Number(msg.totalPages || 0);
        if (totalPages > 0) {
          onProgressRef.current?.({ page: 1, totalPages });
        }
        if (chars < 8) {
          setStatusNote(
            'Little selectable text — regenerate searchable PDF in Admin for better selection.'
          );
        } else {
          setStatusNote('Long-press to select · tools appear above the selection');
          setTimeout(() => setStatusNote(null), 2800);
        }
        return;
      }

      if (type === 'progress') {
        const page = Number(msg.page || 1);
        const totalPages = Number(msg.totalPages || 1);
        if (page >= 1 && totalPages >= 1) {
          onProgressRef.current?.({ page, totalPages });
        }
        return;
      }

      if (type === 'highlight') {
        await onActionRef.current?.({
          type: 'highlight',
          text: String(msg.text || ''),
          color: String(msg.color || '#86efac'),
          colorName: String(msg.colorName || 'green'),
          page: Number(msg.page || 1),
          rectangles: Array.isArray(msg.rectangles) ? (msg.rectangles as HighlightRect[]) : [],
        });
        return;
      }

      if (type === 'askNote') {
        Keyboard.dismiss();
        setPendingNote({
          text: String(msg.text || ''),
          page: Number(msg.page || 1),
          rectangles: Array.isArray(msg.rectangles) ? (msg.rectangles as HighlightRect[]) : [],
        });
        setNoteDraft('');
        setNoteOpen(true);
        return;
      }

      if (type === 'askAi') {
        await onActionRef.current?.({
          type: 'askAi',
          text: String(msg.text || ''),
          page: Number(msg.page || 1),
        });
        return;
      }

      if (type === 'copy') {
        const text = String(msg.text || '');
        await Clipboard.setStringAsync(text);
        await onActionRef.current?.({ type: 'copy', text });
        return;
      }

      if (type === 'more') {
        setMoreText(String(msg.text || ''));
        setMoreOpen(true);
      }
    } catch {
      /* ignore */
    }
  };

  if (downloadError) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{downloadError}</Text>
        <Text style={styles.hint}>
          Open Admin → Books → upload/replace the PDF on the published version, then try again.
        </Text>
      </View>
    );
  }

  if (!html) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Lumina.primary} size="large" />
        <Text style={styles.hint}>Downloading PDF…</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {!ready || !viewerReady ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={Lumina.primary} size="large" />
          <Text style={styles.hint}>Rendering PDF…</Text>
        </View>
      ) : null}
      {statusNote ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{statusNote}</Text>
        </View>
      ) : null}
      <WebView
        ref={webRef}
        style={styles.web}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost' }}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowUniversalAccessFromFileURLs
        mixedContentMode="always"
        setSupportMultipleWindows={false}
        allowsLinkPreview={false}
        contextMenuEnabled={false}
        menuItems={[]}
        keyboardDisplayRequiresUserAction={false}
        // Allow pinch-zoom; selection toolbar counter-scales via visualViewport.
        setBuiltInZoomControls={true}
        setDisplayZoomControls={false}
        {...({ textInteractionEnabled: true } as object)}
        onLoadEnd={() => setReady(true)}
        onMessage={(e) => void handleMessage(e)}
      />

      <BottomSheet visible={noteOpen} onClose={() => setNoteOpen(false)}>
        <Text style={styles.sheetTitle}>Add note</Text>
        <Text style={styles.sheetQuote} numberOfLines={4}>
          “{pendingNote?.text}”
        </Text>
        <TextInput
          style={styles.sheetInput}
          placeholder="Write your note…"
          placeholderTextColor={Lumina.textMuted}
          multiline
          value={noteDraft}
          onChangeText={setNoteDraft}
          autoFocus
        />
        <View style={styles.sheetActions}>
          <Pressable style={styles.sheetSecondary} onPress={() => setNoteOpen(false)}>
            <Text style={styles.sheetSecondaryText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={styles.sheetPrimary}
            onPress={() => {
              if (!pendingNote) return;
              const colorName = 'yellow';
              paintLocalHighlight(
                HIGHLIGHT_COLOR_HEX.yellow,
                pendingNote.page,
                pendingNote.rectangles
              );
              void onActionRef.current?.({
                type: 'note',
                text: pendingNote.text,
                page: pendingNote.page,
                note: noteDraft.trim(),
                colorName,
                rectangles: pendingNote.rectangles,
              });
              webRef.current?.injectJavaScript(
                'window.getSelection && window.getSelection().removeAllRanges(); true;'
              );
              setNoteOpen(false);
            }}>
            <Text style={styles.sheetPrimaryText}>Save</Text>
          </Pressable>
        </View>
      </BottomSheet>

      <BottomSheet visible={moreOpen} onClose={() => setMoreOpen(false)} keyboardAvoiding={false}>
        <Text style={styles.sheetTitle}>More</Text>
        {[
          {
            label: 'Select all',
            run: () => {
              webRef.current?.injectJavaScript('window.__selectAll && window.__selectAll(); true;');
              void onActionRef.current?.({ type: 'selectAll' });
            },
          },
          {
            label: 'Copy',
            run: async () => {
              await Clipboard.setStringAsync(moreText);
              await onActionRef.current?.({ type: 'copy', text: moreText });
            },
          },
          {
            label: 'Share quote',
            run: () => void onActionRef.current?.({ type: 'share', text: moreText }),
          },
        ].map((item) => (
          <Pressable
            key={item.label}
            style={styles.moreRow}
            onPress={() => {
              setMoreOpen(false);
              void item.run();
            }}>
            <Text style={styles.moreRowText}>{item.label}</Text>
          </Pressable>
        ))}
        <Pressable style={styles.moreRow} onPress={() => setMoreOpen(false)}>
          <Text style={[styles.moreRowText, { color: Lumina.textMuted }]}>Cancel</Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function buildViewerHtmlFromData(pdfBase64: string): string {
  const safeData = JSON.stringify(pdfBase64);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <!-- Zoom allowed; selection toolbar stays screen-sized via visualViewport counter-scale. -->
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes, viewport-fit=cover" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; background: #f2f3ff;
      -webkit-user-select: text; user-select: text; -webkit-touch-callout: none;
      -webkit-text-size-adjust: 100%;
    }
    #status { padding: 24px 16px; text-align: center; color: #6b7280; font-size: 14px; }
    #viewer {
      padding: 12px 8px 80px;
      display: flex; flex-direction: column; align-items: center; gap: 14px;
    }
    .page {
      position: relative; background: #fff;
      box-shadow: 0 2px 10px rgba(30, 27, 75, 0.08);
      border-radius: 4px; overflow: hidden;
    }
    .page.placeholder { background: #e8eafc; }
    .page canvas { display: block; width: 100%; height: auto; pointer-events: none; }
    .textLayer {
      position: absolute; inset: 0; z-index: 2; overflow: hidden;
      line-height: 1; transform-origin: 0 0;
    }
    .textLayer span, .textLayer br {
      color: rgba(0,0,0,0.01); position: absolute; white-space: pre; cursor: text;
      transform-origin: 0% 0%; -webkit-user-select: text; user-select: text;
    }
    .textLayer span::selection { background: rgba(134, 239, 172, 0.55); color: transparent; }
    .hl {
      position: absolute; z-index: 1; pointer-events: none;
      border-radius: 3px; mix-blend-mode: multiply;
    }
    #selBar {
      position: fixed; z-index: 9999; display: none; align-items: center; gap: 8px;
      left: 0; top: 0; right: auto; bottom: auto;
      width: max-content; max-width: none;
      padding: 8px 12px; background: #1e293b; border-radius: 999px;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.35);
      overflow-x: auto; -webkit-overflow-scrolling: touch; white-space: nowrap;
      transform-origin: 0 0;
      box-sizing: border-box;
    }
    #selBar.show { display: inline-flex; }
    .swatch {
      width: 18px; height: 18px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,0.85); flex: 0 0 auto;
    }
    .sep { width: 1px; height: 18px; background: rgba(148,163,184,0.45); flex: 0 0 auto; }
    .tool {
      display: inline-flex; align-items: center; gap: 5px;
      color: #e2e8f0; font: 600 12px -apple-system, system-ui, sans-serif;
      background: transparent; border: 0; padding: 4px 2px; flex: 0 0 auto;
    }
    .tool.ai { color: #7dd3fc; }
    .tool.more {
      width: 28px; height: 28px; border-radius: 14px;
      justify-content: center; color: #cbd5e1; font-size: 18px; letter-spacing: 1px;
    }
    .icon { font-size: 13px; line-height: 1; }
    #pageBadge {
      position: fixed; z-index: 20; left: 0; top: 0;
      background: rgba(30,41,59,0.88); color: #fff;
      font: 700 12px -apple-system, system-ui, sans-serif;
      padding: 6px 10px; border-radius: 999px;
      transform-origin: 0 0;
    }
  </style>
</head>
<body>
  <div id="status">Opening PDF…</div>
  <div id="viewer"></div>
  <div id="pageBadge" style="display:none">1 / 1</div>
  <div id="selBar" role="toolbar">
    <button type="button" class="swatch" data-color="#86efac" data-name="green" style="background:#86efac"></button>
    <button type="button" class="swatch" data-color="#c4b5fd" data-name="purple" style="background:#c4b5fd"></button>
    <button type="button" class="swatch" data-color="#93c5fd" data-name="blue" style="background:#93c5fd"></button>
    <button type="button" class="swatch" data-color="#fdba74" data-name="orange" style="background:#fdba74"></button>
    <span class="sep"></span>
    <button type="button" class="tool" data-act="note"><span class="icon">✎</span>Add Note</button>
    <button type="button" class="tool ai" data-act="askAi"><span class="icon">✦</span>Ask AI</button>
    <button type="button" class="tool" data-act="copy"><span class="icon">⧉</span>Copy</button>
    <button type="button" class="tool more" data-act="more" aria-label="More">···</button>
  </div>
  <script type="module">
    import * as pdfjsLib from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.min.mjs';
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';

    const statusEl = document.getElementById('status');
    const viewer = document.getElementById('viewer');
    const selBar = document.getElementById('selBar');
    const pageBadge = document.getElementById('pageBadge');
    const pdfBase64 = ${safeData};
    let pdfDoc = null;
    let scale = 1;
    let lastPage = 1;
    let totalPages = 1;
    let selectableChars = 0;
    const rendered = new Map();
    const KEEP = 4; // pages kept around viewport for large books

    function post(payload) {
      try { window.ReactNativeWebView?.postMessage(JSON.stringify(payload)); } catch {}
    }

    function getSelectedText() {
      const sel = window.getSelection();
      return (sel && String(sel.toString() || '').trim()) || '';
    }

    function selectionPage() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return lastPage;
      let node = sel.anchorNode;
      if (node && node.nodeType === 3) node = node.parentElement;
      const page = node && node.closest ? node.closest('.page') : null;
      if (page && page.dataset.page) return Number(page.dataset.page) || 1;
      return lastPage;
    }

    function selectionRectsNormalized() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return [];
      const range = sel.getRangeAt(0);
      const clientRects = Array.from(range.getClientRects());
      let node = sel.anchorNode;
      if (node && node.nodeType === 3) node = node.parentElement;
      const pageEl = node && node.closest ? node.closest('.page') : null;
      if (!pageEl) return [];
      const pageBox = pageEl.getBoundingClientRect();
      const pw = pageBox.width || 1;
      const ph = pageBox.height || 1;
      return clientRects
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => ({
          x: (r.left - pageBox.left) / pw,
          y: (r.top - pageBox.top) / ph,
          width: r.width / pw,
          height: r.height / ph,
        }));
    }

    function paintRectsOnPage(page, color, rectangles) {
      const pageEl = document.querySelector('.page[data-page="' + page + '"]');
      if (!pageEl || !rectangles || !rectangles.length) return;
      const pw = pageEl.clientWidth || 1;
      const ph = pageEl.clientHeight || 1;
      rectangles.forEach((r) => {
        if (!r || r.width <= 0 || r.height <= 0) return;
        const mark = document.createElement('div');
        mark.className = 'hl';
        mark.style.left = (r.x * pw) + 'px';
        mark.style.top = (r.y * ph) + 'px';
        mark.style.width = (r.width * pw) + 'px';
        mark.style.height = Math.max(r.height * ph, 8) + 'px';
        mark.style.background = color;
        pageEl.appendChild(mark);
      });
    }

    window.__restoreHighlights = function(marks) {
      if (!Array.isArray(marks)) return;
      marks.forEach((m) => {
        if (!m) return;
        paintRectsOnPage(m.page || 1, m.color || '#86efac', m.rectangles || []);
      });
    };

    function viewportInfo() {
      const vv = window.visualViewport;
      return {
        scale: vv && vv.scale ? vv.scale : 1,
        offsetLeft: vv ? vv.offsetLeft : 0,
        offsetTop: vv ? vv.offsetTop : 0,
        width: vv ? vv.width : window.innerWidth,
        height: vv ? vv.height : window.innerHeight,
      };
    }

    /**
     * Place fixed UI at visual-viewport coords (screenLeft/Top) at true screen size.
     * Cancels pinch-zoom so Ask AI / Copy stay readable while the PDF stays zoomed.
     */
    function placeUnscaled(el, screenLeft, screenTop, maxWidth) {
      const vp = viewportInfo();
      const inv = 1 / vp.scale;
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transformOrigin = '0 0';
      el.style.transform =
        'translate(' + (vp.offsetLeft + screenLeft) + 'px,' + (vp.offsetTop + screenTop) + 'px) scale(' + inv + ')';
      if (maxWidth != null) el.style.maxWidth = maxWidth + 'px';
    }

    function positionPageBadge() {
      if (pageBadge.style.display === 'none') return;
      const vp = viewportInfo();
      const w = pageBadge.offsetWidth || 56;
      const h = pageBadge.offsetHeight || 28;
      placeUnscaled(pageBadge, vp.width - w - 12, vp.height - h - 16, null);
    }

    function hideToolbar() {
      selBar.classList.remove('show');
      selBar.style.transform = '';
      selBar.style.maxWidth = '';
    }

    function positionToolbar() {
      const sel = window.getSelection();
      const text = getSelectedText();
      if (!sel || !sel.rangeCount || !text) {
        hideToolbar();
        positionPageBadge();
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect || (!rect.width && !rect.height)) {
        hideToolbar();
        positionPageBadge();
        return;
      }

      const vp = viewportInfo();
      const gap = 12;

      selBar.classList.add('show');
      // Cap width to visible screen so all actions stay reachable when zoomed.
      selBar.style.maxWidth = Math.max(160, vp.width - 16) + 'px';

      const barW = Math.min(selBar.offsetWidth || 280, vp.width - 16);
      const barH = selBar.offsetHeight || 40;

      // Selection box relative to the visible (zoomed) screen.
      const selLeft = rect.left - vp.offsetLeft;
      const selRight = rect.right - vp.offsetLeft;
      const selTop = rect.top - vp.offsetTop;
      const selBottom = rect.bottom - vp.offsetTop;
      const selMidX = (selLeft + selRight) / 2;

      let screenLeft = selMidX - barW / 2;
      screenLeft = Math.max(8, Math.min(screenLeft, vp.width - barW - 8));

      // Prefer above selection; if not enough space, place below.
      const spaceAbove = selTop - 8;
      const spaceBelow = vp.height - selBottom - 8;
      let screenTop;
      if (spaceAbove >= barH + gap) {
        screenTop = selTop - barH - gap;
      } else if (spaceBelow >= barH + gap) {
        screenTop = selBottom + gap;
      } else if (spaceAbove >= spaceBelow) {
        screenTop = Math.max(8, selTop - barH - gap);
      } else {
        screenTop = Math.min(vp.height - barH - 8, selBottom + gap);
      }

      placeUnscaled(selBar, screenLeft, screenTop, vp.width - 16);
      positionPageBadge();
      lastPage = selectionPage();
    }

    function scheduleToolbar() {
      requestAnimationFrame(() => requestAnimationFrame(positionToolbar));
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleToolbar);
      window.visualViewport.addEventListener('scroll', scheduleToolbar);
    }

    window.__applyHighlight = function(color, colorName) {
      const text = getSelectedText();
      if (!text) return;
      const page = selectionPage();
      const rectangles = selectionRectsNormalized();
      paintRectsOnPage(page, color, rectangles);
      post({ type: 'highlight', text, color, colorName, page, rectangles });
      window.getSelection()?.removeAllRanges();
      hideToolbar();
    };

    window.__selectAll = function() {
      const layer = document.querySelector('.page[data-page="' + lastPage + '"] .textLayer');
      if (!layer) return;
      const range = document.createRange();
      range.selectNodeContents(layer);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      scheduleToolbar();
    };

    document.addEventListener('selectionchange', scheduleToolbar);
    document.addEventListener('scroll', scheduleToolbar, true);
    window.addEventListener('resize', scheduleToolbar);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    selBar.addEventListener('mousedown', (e) => e.preventDefault());
    selBar.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

    selBar.querySelectorAll('.swatch').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        window.__applyHighlight(btn.getAttribute('data-color'), btn.getAttribute('data-name'));
      });
    });

    selBar.querySelectorAll('.tool').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const act = btn.getAttribute('data-act');
        const text = getSelectedText();
        const page = selectionPage();
        const rectangles = selectionRectsNormalized();
        if (act === 'note') {
          if (!text) return;
          post({ type: 'askNote', text, page, rectangles });
          selBar.classList.remove('show');
          return;
        }
        if (act === 'askAi') {
          if (!text) return;
          post({ type: 'askAi', text, page });
          return;
        }
        if (act === 'copy') {
          if (!text) return;
          post({ type: 'copy', text });
          return;
        }
        if (act === 'more') post({ type: 'more', text });
      });
    });

    async function renderPage(pageNumber) {
      if (!pdfDoc || rendered.has(pageNumber)) return;
      const pageEl = document.querySelector('.page[data-page="' + pageNumber + '"]');
      if (!pageEl) return;
      rendered.set(pageNumber, 'loading');
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const viewport = page.getViewport({ scale });
        pageEl.style.width = Math.floor(viewport.width) + 'px';
        pageEl.style.height = Math.floor(viewport.height) + 'px';
        pageEl.classList.remove('placeholder');
        pageEl.innerHTML = '';

        const canvas = document.createElement('canvas');
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = Math.floor(viewport.width) + 'px';
        canvas.style.height = Math.floor(viewport.height) + 'px';
        const ctx = canvas.getContext('2d', { alpha: false });
        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;
        pageEl.appendChild(canvas);

        const textLayerDiv = document.createElement('div');
        textLayerDiv.className = 'textLayer';
        textLayerDiv.style.setProperty('--scale-factor', String(scale));
        pageEl.appendChild(textLayerDiv);

        await page.render({ canvasContext: ctx, viewport, transform }).promise;
        const textContent = await page.getTextContent({ includeMarkedContent: true });
        const items = textContent.items || [];
        selectableChars += items.reduce((n, item) => n + ((item && item.str) ? String(item.str).length : 0), 0);

        let layered = false;
        try {
          if (typeof pdfjsLib.TextLayer === 'function') {
            const textLayer = new pdfjsLib.TextLayer({
              textContentSource: textContent,
              container: textLayerDiv,
              viewport,
            });
            await textLayer.render();
            layered = textLayerDiv.childNodes.length > 0;
          }
        } catch (_) { layered = false; }

        if (!layered) {
          textLayerDiv.innerHTML = '';
          for (const item of items) {
            if (!item || item.str == null || item.str === '') continue;
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]);
            const span = document.createElement('span');
            span.textContent = item.str;
            span.style.left = tx[4] + 'px';
            span.style.top = (tx[5] - fontHeight) + 'px';
            span.style.fontSize = fontHeight + 'px';
            span.style.fontFamily = 'sans-serif';
            textLayerDiv.appendChild(span);
          }
        }
        rendered.set(pageNumber, 'done');
      } catch (err) {
        rendered.delete(pageNumber);
        pageEl.textContent = 'Failed to render page ' + pageNumber;
      }
    }

    function unrenderPage(pageNumber) {
      if (!rendered.has(pageNumber)) return;
      const pageEl = document.querySelector('.page[data-page="' + pageNumber + '"]');
      if (!pageEl) return;
      const h = pageEl.style.height || pageEl.clientHeight + 'px';
      const w = pageEl.style.width || pageEl.clientWidth + 'px';
      pageEl.innerHTML = '';
      pageEl.classList.add('placeholder');
      pageEl.style.height = h;
      pageEl.style.width = w;
      rendered.delete(pageNumber);
    }

    function syncVisiblePages() {
      const pages = Array.from(document.querySelectorAll('.page'));
      if (!pages.length) return;
      let best = 1;
      let bestScore = -1;
      const mid = window.innerHeight * 0.35;
      const visibleSet = new Set();

      pages.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
        const n = Number(el.dataset.page || 1);
        if (visible > 0) visibleSet.add(n);
        if (visible > bestScore) {
          bestScore = visible;
          best = n;
        }
        if (rect.top <= mid && rect.bottom >= mid) {
          best = n;
          bestScore = Number.MAX_SAFE_INTEGER;
        }
      });

      const minKeep = Math.max(1, best - KEEP);
      const maxKeep = Math.min(totalPages, best + KEEP);
      for (let i = minKeep; i <= maxKeep; i++) visibleSet.add(i);

      visibleSet.forEach((n) => { void renderPage(n); });
      Array.from(rendered.keys()).forEach((n) => {
        if (n < minKeep || n > maxKeep) unrenderPage(n);
      });

      if (best !== lastPage && bestScore > 0) {
        lastPage = best;
        pageBadge.textContent = best + ' / ' + totalPages;
        post({ type: 'progress', page: best, totalPages });
      }
      positionPageBadge();
    }

    try {
      statusEl.textContent = 'Opening PDF…';
      // Bytes already fetched by the native app (avoids R2 CORS / Missing PDF in WKWebView).
      const binary = atob(pdfBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise;

      totalPages = pdfDoc.numPages;
      statusEl.style.display = 'none';
      pageBadge.style.display = 'block';
      pageBadge.textContent = '1 / ' + totalPages;
      positionPageBadge();

      const width = Math.max(320, Math.min(window.innerWidth - 16, 900));
      const first = await pdfDoc.getPage(1);
      const base = first.getViewport({ scale: 1 });
      scale = width / base.width;
      const firstViewport = first.getViewport({ scale });

      // Placeholder slots for all pages (cheap) — content renders lazily
      for (let i = 1; i <= totalPages; i++) {
        const wrap = document.createElement('div');
        wrap.className = 'page placeholder';
        wrap.dataset.page = String(i);
        wrap.style.width = Math.floor(firstViewport.width) + 'px';
        wrap.style.height = Math.floor(firstViewport.height) + 'px';
        viewer.appendChild(wrap);
      }

      await renderPage(1);
      // Peek next couple pages
      void renderPage(2);
      void renderPage(3);

      post({ type: 'ready', selectableChars, totalPages });

      let scrollTimer = null;
      document.addEventListener('scroll', () => {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(syncVisiblePages, 120);
      }, true);
      syncVisiblePages();
    } catch (err) {
      const message = err?.message || 'Unable to open PDF';
      statusEl.textContent = message;
      post({ type: 'error', message });
    }
  </script>
</body>
</html>`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Lumina.surfaceLow },
  web: { flex: 1, backgroundColor: 'transparent' },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    backgroundColor: Lumina.surfaceLow,
  },
  banner: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: Lumina.primaryContainerAlt,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Lumina.outline,
  },
  bannerText: {
    color: Lumina.onPrimaryContainer,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
    backgroundColor: Lumina.surfaceLow,
  },
  hint: { color: Lumina.textMuted, fontSize: 13 },
  errorText: { color: Lumina.danger, textAlign: 'center', fontWeight: '600' },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  sheetQuote: {
    color: Lumina.textSecondary,
    fontStyle: 'italic',
    fontSize: 13,
    lineHeight: 18,
  },
  sheetInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: Lumina.outline,
    borderRadius: Radius.md,
    padding: 12,
    textAlignVertical: 'top',
    color: Lumina.text,
    backgroundColor: Lumina.surfaceLow,
  },
  sheetActions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginBottom: 4 },
  sheetSecondary: { paddingHorizontal: 14, paddingVertical: 10 },
  sheetSecondaryText: { color: Lumina.textMuted, fontWeight: '700' },
  sheetPrimary: {
    backgroundColor: Lumina.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sheetPrimaryText: { color: Lumina.onPrimary, fontWeight: '800' },
  moreRow: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Lumina.outline,
  },
  moreRowText: {
    fontSize: 16,
    fontWeight: '700',
    color: Lumina.textStrong,
  },
});
