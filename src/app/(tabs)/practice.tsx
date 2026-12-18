import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { ApiError, resolveMediaUrl } from '@/api/client';
import {
  formatFileSize,
  getPyqDownloadUrl,
  getPyqFilters,
  listPyqs,
  type EducationCategoryName,
  type PyqFilterOptionsResponse,
  type PyqPagination,
  type StudentPyqPaper,
} from '@/api/pyq';
import { AppIcon, IconButton } from '@/components/ui/AppIcon';
import { Screen, SectionHeader } from '@/components/ui/Screen';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius, Spacing } from '@/constants/theme';

type ChipOption = { value: string; label: string };

type FilterStepKey =
  | 'authority'
  | 'institution'
  | 'program'
  | 'session'
  | 'level'
  | 'stream'
  | 'subject'
  | 'year';

type FilterStep = {
  key: FilterStepKey;
  label: string;
  optional?: boolean;
  allLabel?: string;
  value: string;
  options: ChipOption[];
};

const STEP_ORDER: Record<EducationCategoryName | 'DEFAULT', FilterStepKey[]> = {
  SCHOOL: ['authority', 'level', 'stream', 'subject', 'year'],
  COLLEGE: ['authority', 'institution', 'program', 'session', 'level', 'subject', 'year'],
  PROFESSIONAL: ['authority', 'program', 'level', 'subject', 'year'],
  COMPETITIVE: ['authority', 'subject', 'year'],
  DEFAULT: ['authority', 'subject', 'year'],
};

function ChipScroller({
  options,
  value,
  onChange,
  includeAll = true,
  allLabel = 'All',
}: {
  options: ChipOption[];
  value: string;
  onChange: (next: string) => void;
  includeAll?: boolean;
  allLabel?: string;
}) {
  if (!options.length && !includeAll) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}>
      {includeAll ? (
        <Pressable
          onPress={() => onChange('')}
          style={[styles.chip, !value && styles.chipActive]}>
          <Text style={[styles.chipText, !value && styles.chipTextActive]}>{allLabel}</Text>
        </Pressable>
      ) : null}
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.chip, active && styles.chipActive]}>
            <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function FilterSkeleton() {
  return (
    <View style={styles.filterBlocks}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.filterBlock}>
          <View style={[styles.skeletonBar, { width: 70 + row * 14 }]} />
          <View style={styles.chipRow}>
            {[64, 88, 72, 96].map((w, i) => (
              <View key={i} style={[styles.skeletonChip, { width: w }]} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function PaperSkeleton({ width }: { width: number }) {
  return (
    <View style={[styles.paperTile, { width }]}>
      <View style={styles.paperTop}>
        <View style={[styles.skeletonChip, { width: 44, height: 20 }]} />
      </View>
      <View style={[styles.skeletonBar, { width: '90%', height: 12 }]} />
      <View style={[styles.skeletonBar, { width: '60%' }]} />
      <View style={styles.tileActions}>
        <View style={styles.skeletonIcon} />
        <View style={styles.skeletonIcon} />
      </View>
    </View>
  );
}

function categoryEmoji(name?: EducationCategoryName | string | null) {
  switch (name) {
    case 'SCHOOL':
      return '🏫';
    case 'COLLEGE':
      return '🎓';
    case 'PROFESSIONAL':
      return '💼';
    case 'COMPETITIVE':
      return '🏆';
    default:
      return '📄';
  }
}

function PaperTile({
  paper,
  width,
  downloading,
  onView,
  onDownload,
}: {
  paper: StudentPyqPaper;
  width: number;
  downloading: boolean;
  onView: () => void;
  onDownload: () => void;
}) {
  const meta = [
    paper.authority?.shortName || paper.authority?.name,
    paper.program?.shortName || paper.program?.name,
    paper.academicLevel?.name,
    paper.stream,
    paper.examStage,
  ].filter(Boolean);
  const scope = paper.institution?.name
    ? paper.institution.name
    : paper.educationCategory?.name === 'COLLEGE'
      ? 'University-wide'
      : null;

  return (
    <Pressable style={[styles.paperTile, { width }]} onPress={onView}>
      <View style={styles.paperTop}>
        <View style={styles.yearBadge}>
          <Text style={styles.yearBadgeText}>{paper.paperYear || '—'}</Text>
        </View>
        <Text style={styles.fileSize}>{formatFileSize(paper.originalFile?.fileSize)}</Text>
      </View>

      <Text style={styles.paperTitle} numberOfLines={2}>
        {paper.title}
      </Text>

      {paper.subject?.name ? (
        <Text style={styles.subjectText} numberOfLines={1}>
          {paper.subject.name}
        </Text>
      ) : null}

      {meta.length ? (
        <Text style={styles.paperMeta} numberOfLines={1}>
          {meta.join(' · ')}
        </Text>
      ) : null}

      {scope ? (
        <Text style={styles.scopeText} numberOfLines={1}>
          {scope}
        </Text>
      ) : null}

      <View style={styles.tileActions}>
        <IconButton name="view" label="View PDF" variant="primary" size={32} onPress={onView} />
        <IconButton
          name="download"
          label="Download PDF"
          size={32}
          loading={downloading}
          onPress={onDownload}
        />
      </View>
    </Pressable>
  );
}

const PAPER_GAP = 10;

export default function PracticePyqScreen() {
  const toast = useToast();
  const { width: windowWidth } = useWindowDimensions();
  const paperWidth = Math.floor((Math.min(windowWidth, 800) - Spacing.three * 2 - PAPER_GAP) / 2);

  const [categoryId, setCategoryId] = useState('');
  const [authorityId, setAuthorityId] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [programId, setProgramId] = useState('');
  const [academicSessionId, setAcademicSessionId] = useState('');
  const [academicLevelId, setAcademicLevelId] = useState('');
  const [stream, setStream] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [paperYear, setPaperYear] = useState('');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [filters, setFilters] = useState<PyqFilterOptionsResponse | null>(null);
  /** Category the current `filters` options were loaded for. */
  const [filtersFor, setFiltersFor] = useState<string | null>(null);
  const [loadingFilters, setLoadingFilters] = useState(true);
  const filtersReq = useRef(0);
  const papersReq = useRef(0);
  const [papers, setPapers] = useState<StudentPyqPaper[]>([]);
  const [pagination, setPagination] = useState<PyqPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [loadingPapers, setLoadingPapers] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => filters?.categories.find((c) => c.id === categoryId) ?? null,
    [filters, categoryId]
  );
  const catName = selectedCategory?.name ?? filters?.selectedCategory ?? null;

  const loadFilters = useCallback(async () => {
    const reqId = ++filtersReq.current;
    setLoadingFilters(true);
    try {
      const data = await getPyqFilters({
        educationCategoryId: categoryId || undefined,
        authorityId: authorityId || undefined,
        institutionId: institutionId || undefined,
        programId: programId || undefined,
        academicLevelId: academicLevelId || undefined,
        academicSessionId: academicSessionId || undefined,
        stream: stream || undefined,
        subjectId: subjectId || undefined,
      });
      if (reqId !== filtersReq.current) return;
      setFilters(data);
      setFiltersFor(categoryId);
    } catch (e) {
      if (reqId !== filtersReq.current) return;
      toast.error(e instanceof ApiError ? e.message : 'Could not load PYQ filters');
    } finally {
      if (reqId === filtersReq.current) setLoadingFilters(false);
    }
  }, [
    categoryId,
    authorityId,
    institutionId,
    programId,
    academicLevelId,
    academicSessionId,
    stream,
    subjectId,
    toast,
  ]);

  const fetchPapers = useCallback(
    async (targetPage = 1, append = false) => {
      const reqId = ++papersReq.current;
      if (append) setLoadingMore(true);
      else setLoadingPapers(true);
      setErrorMsg(null);
      try {
        const res = await listPyqs({
          page: targetPage,
          limit: 15,
          search: search.trim() || undefined,
          educationCategoryId: categoryId || undefined,
          authorityId: authorityId || undefined,
          institutionId: institutionId || undefined,
          programId: programId || undefined,
          academicSessionId: academicSessionId || undefined,
          academicLevelId: academicLevelId || undefined,
          stream: stream || undefined,
          subjectId: subjectId || undefined,
          paperYear: paperYear ? Number(paperYear) : undefined,
        });
        if (reqId !== papersReq.current) return;
        setPapers((prev) => (append ? [...prev, ...res.items] : res.items));
        setPagination(
          res.pagination ?? {
            page: targetPage,
            limit: 15,
            total: res.items.length,
            totalPages: 1,
          }
        );
      } catch (e) {
        if (reqId !== papersReq.current) return;
        const msg = e instanceof ApiError ? e.message : 'Failed to load PYQ papers';
        setErrorMsg(msg);
        if (!append) setPapers([]);
        toast.error(msg);
      } finally {
        if (reqId === papersReq.current) {
          setLoadingPapers(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [
      search,
      categoryId,
      authorityId,
      institutionId,
      programId,
      academicSessionId,
      academicLevelId,
      stream,
      subjectId,
      paperYear,
      toast,
    ]
  );

  useEffect(() => {
    void loadFilters();
  }, [loadFilters]);

  useEffect(() => {
    setLoadingPapers(true);
    const timer = setTimeout(() => {
      void fetchPapers(1, false);
    }, 160);
    return () => clearTimeout(timer);
  }, [fetchPapers]);

  function resetDeepFilters() {
    setAuthorityId('');
    setInstitutionId('');
    setProgramId('');
    setAcademicSessionId('');
    setAcademicLevelId('');
    setStream('');
    setSubjectId('');
    setPaperYear('');
  }

  function onSelectCategory(nextId: string) {
    if (nextId === categoryId) return;
    setCategoryId(nextId);
    resetDeepFilters();
    setFiltersOpen(Boolean(nextId));
    // Drop the previous category's results right away instead of showing them until the reply lands.
    setPapers([]);
    setLoadingPapers(true);
    setLoadingFilters(true);
  }

  async function handleDownload(paper: StudentPyqPaper) {
    setDownloadingId(paper.id);
    try {
      const res = await getPyqDownloadUrl(paper.id);
      const url = resolveMediaUrl(res.url);
      if (!url) {
        toast.error('Download link unavailable');
        return;
      }
      if (Platform.OS === 'web') await Linking.openURL(url);
      else await WebBrowser.openBrowserAsync(url);
      toast.success(`Opened ${res.fileName}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to download PDF');
    } finally {
      setDownloadingId(null);
    }
  }

  const hasDeepFilters = Boolean(
    authorityId ||
      institutionId ||
      programId ||
      academicSessionId ||
      academicLevelId ||
      stream ||
      subjectId ||
      paperYear
  );

  const filtersStale = filtersFor !== categoryId;
  const activeFilterCount = [
    authorityId,
    institutionId,
    programId,
    academicSessionId,
    academicLevelId,
    stream,
    subjectId,
    paperYear,
  ].filter(Boolean).length;

  const authorityLabel =
    catName === 'SCHOOL'
      ? 'Board'
      : catName === 'COLLEGE'
        ? 'University'
        : catName === 'COMPETITIVE'
          ? 'Exam'
          : 'Authority';

  const stepValues: Record<FilterStepKey, string> = {
    authority: authorityId,
    institution: institutionId,
    program: programId,
    session: academicSessionId,
    level: academicLevelId,
    stream,
    subject: subjectId,
    year: paperYear,
  };
  const stepSetters: Record<FilterStepKey, (v: string) => void> = {
    authority: setAuthorityId,
    institution: setInstitutionId,
    program: setProgramId,
    session: setAcademicSessionId,
    level: setAcademicLevelId,
    stream: setStream,
    subject: setSubjectId,
    year: setPaperYear,
  };
  const stepOptions: Record<FilterStepKey, ChipOption[]> = {
    authority: (filters?.authorities ?? []).map((a) => ({
      value: a.id,
      label: a.shortName || a.name,
    })),
    institution: (filters?.institutions ?? []).map((i) => ({ value: i.id, label: i.name })),
    program: (filters?.programs ?? []).map((p) => ({ value: p.id, label: p.shortName || p.name })),
    session: (filters?.academicSessions ?? []).map((s) => ({ value: s.id, label: s.name })),
    level: (filters?.academicLevels ?? []).map((l) => ({ value: l.id, label: l.name })),
    stream: (filters?.streams ?? []).map((st) => ({ value: st, label: st })),
    subject: (filters?.subjects ?? []).map((s) => ({ value: s.id, label: s.name })),
    year: (filters?.years ?? []).map((y) => ({ value: String(y), label: String(y) })),
  };
  const stepMeta: Record<FilterStepKey, { label: string; optional?: boolean; allLabel?: string }> = {
    authority: { label: authorityLabel },
    institution: { label: 'College', optional: true, allLabel: 'All colleges' },
    program: { label: 'Program' },
    session: { label: 'Session', optional: true },
    level: { label: catName === 'SCHOOL' ? 'Class' : 'Semester' },
    stream: { label: 'Stream', optional: true },
    subject: { label: 'Subject' },
    year: { label: 'Year', optional: true },
  };

  const stepOrder = STEP_ORDER[catName ?? 'DEFAULT'] ?? STEP_ORDER.DEFAULT;
  const allSteps: FilterStep[] = stepOrder
    .map((key) => ({
      key,
      ...stepMeta[key],
      value: stepValues[key],
      options: stepOptions[key],
    }))
    .filter((s) => s.options.length > 0 || Boolean(s.value));

  // Reveal steps in order; stop after the first required step still waiting for a pick.
  const visibleSteps: FilterStep[] = [];
  let pendingStep: FilterStep | null = null;
  let nextStep: FilterStep | null = null;
  for (let i = 0; i < allSteps.length; i++) {
    const step = allSteps[i];
    visibleSteps.push(step);
    if (!step.optional && !step.value) {
      pendingStep = step;
      nextStep = allSteps[i + 1] ?? null;
      break;
    }
  }

  const firstStepLabel = (allSteps[0]?.label ?? authorityLabel).toLowerCase();
  const selectedSummary = allSteps
    .filter((s) => s.value)
    .map((s) => s.options.find((o) => o.value === s.value)?.label ?? s.value)
    .join(' › ');

  function onStepChange(key: FilterStepKey, value: string) {
    stepSetters[key](value);
    const idx = stepOrder.indexOf(key);
    stepOrder.slice(idx + 1).forEach((k) => stepSetters[k](''));
  }

  return (
    <Screen
      title="PYQ Papers"
      scroll
      compact
      right={
        <IconButton
          name="refresh"
          label="Refresh papers"
          size={32}
          loading={refreshing}
          onPress={() => {
            setRefreshing(true);
            void Promise.all([loadFilters(), fetchPapers(1, false)]);
          }}
        />
      }>
      <View style={styles.searchCard}>
        <AppIcon name="search" size={16} color={Lumina.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search subject, title, year…"
          placeholderTextColor={Lumina.textMuted}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {(search.trim() || hasDeepFilters || categoryId) && (
          <IconButton
            name="close"
            label="Clear search and filters"
            variant="plain"
            size={26}
            onPress={() => {
              setSearch('');
              setCategoryId('');
              resetDeepFilters();
              setFiltersOpen(false);
            }}
          />
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryRow}>
        <Pressable
          onPress={() => onSelectCategory('')}
          style={[styles.categoryCard, !categoryId && styles.categoryCardActive]}>
          <Text style={styles.categoryEmoji}>📚</Text>
          <Text style={[styles.categoryLabel, !categoryId && styles.categoryLabelActive]}>All</Text>
        </Pressable>
        {(filters?.categories ?? []).map((cat) => {
          const active = categoryId === cat.id;
          return (
            <Pressable
              key={cat.id}
              onPress={() => onSelectCategory(cat.id)}
              style={[styles.categoryCard, active && styles.categoryCardActive]}>
              <Text style={styles.categoryEmoji}>{categoryEmoji(cat.name)}</Text>
              <Text style={[styles.categoryLabel, active && styles.categoryLabelActive]} numberOfLines={1}>
                {cat.label.replace(' Education', '').replace(' / University', '')}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {categoryId ? (
        <View style={styles.filterPanel}>
          <View style={styles.filterPanelHead}>
            <View style={styles.filterPanelTitleRow}>
              <Text style={styles.filterPanelTitle}>Refine</Text>
              {activeFilterCount > 0 ? (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{activeFilterCount}</Text>
                </View>
              ) : null}
              {loadingFilters && !filtersStale ? (
                <View style={styles.updatingRow}>
                  <ActivityIndicator size="small" color={Lumina.primary} />
                  <Text style={styles.updatingText}>Updating…</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.filterPanelActions}>
              {activeFilterCount > 0 ? (
                <IconButton
                  name="reset"
                  label="Reset filters"
                  variant="plain"
                  size={28}
                  onPress={resetDeepFilters}
                />
              ) : null}
              <IconButton
                name={filtersOpen ? 'collapse' : 'expand'}
                label={filtersOpen ? 'Hide filters' : 'Show filters'}
                size={28}
                onPress={() => setFiltersOpen((v) => !v)}
              />
            </View>
          </View>

          {filtersOpen && (filtersStale || !filters) ? (
            <FilterSkeleton />
          ) : filtersOpen ? (
            <View
              style={[styles.filterBlocks, loadingFilters && styles.dimmed]}
              pointerEvents={loadingFilters ? 'none' : 'auto'}>
              {visibleSteps.length === 0 ? (
                <Text style={styles.filterHint}>No filters available for this category yet.</Text>
              ) : null}
              {visibleSteps.map((step, idx) => {
                const done = Boolean(step.value);
                return (
                  <View key={step.key} style={styles.stepBlock}>
                    <View style={styles.stepHead}>
                      <View style={[styles.stepDot, done && styles.stepDotDone]}>
                        <Text style={[styles.stepDotText, done && styles.stepDotTextDone]}>
                          {done ? '✓' : idx + 1}
                        </Text>
                      </View>
                      <Text style={styles.filterLabel}>{step.label}</Text>
                      {step.optional ? <Text style={styles.optionalTag}>Optional</Text> : null}
                    </View>
                    <ChipScroller
                      value={step.value}
                      onChange={(val) => onStepChange(step.key, val)}
                      allLabel={step.allLabel}
                      options={step.options}
                    />
                  </View>
                );
              })}
              {nextStep ? (
                <View style={styles.nextHint}>
                  <Text style={styles.nextHintText}>
                    Select a {pendingStep?.label ?? 'filter'} to see {nextStep.label} options
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <Text style={styles.filterHint}>
              {selectedSummary
                ? selectedSummary
                : `Tap ▾ to choose ${firstStepLabel} step by step.`}
            </Text>
          )}
        </View>
      ) : null}

      <SectionHeader title="Papers" compact />
      <View style={styles.countRow}>
        <Text style={styles.countText}>
          {loadingPapers && !papers.length
            ? 'Finding papers…'
            : `${pagination.total} ${pagination.total === 1 ? 'paper' : 'papers'}${
                selectedCategory ? ` · ${selectedCategory.label}` : ''
              }`}
        </Text>
        {loadingPapers && papers.length ? (
          <View style={styles.updatingRow}>
            <ActivityIndicator size="small" color={Lumina.primary} />
            <Text style={styles.updatingText}>Updating…</Text>
          </View>
        ) : null}
      </View>

      {loadingPapers && !papers.length ? (
        <View style={styles.grid}>
          {[0, 1, 2, 3].map((i) => (
            <PaperSkeleton key={i} width={paperWidth} />
          ))}
        </View>
      ) : errorMsg ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Couldn’t load papers</Text>
          <Text style={styles.emptySub}>Check your connection and try again.</Text>
          <IconButton
            name="refresh"
            label="Retry"
            variant="primary"
            size={38}
            onPress={() => void fetchPapers(1, false)}
          />
        </View>
      ) : papers.length === 0 ? (
        <View style={styles.emptyCard}>
          <AppIcon name="doc" size={26} color={Lumina.textMuted} />
          <Text style={styles.emptyTitle}>No published papers yet</Text>
          <Text style={styles.emptySub}>
            {hasDeepFilters || categoryId
              ? 'Try clearing filters.'
              : 'Ask admin to upload and publish a PYQ PDF.'}
          </Text>
          {(hasDeepFilters || categoryId) && (
            <IconButton
              name="reset"
              label="Clear filters"
              size={38}
              onPress={() => {
                setCategoryId('');
                resetDeepFilters();
                setFiltersOpen(false);
              }}
            />
          )}
        </View>
      ) : (
        <View
          style={[styles.grid, loadingPapers && styles.dimmed]}
          pointerEvents={loadingPapers ? 'none' : 'auto'}>
          {papers.map((paper) => (
            <PaperTile
              key={paper.id}
              paper={paper}
              width={paperWidth}
              downloading={downloadingId === paper.id}
              onView={() =>
                router.push({
                  pathname: '/pyq/paper/[paperId]',
                  params: { paperId: paper.id },
                })
              }
              onDownload={() => void handleDownload(paper)}
            />
          ))}

          {pagination.page < pagination.totalPages ? (
            <View style={styles.loadMoreRow}>
              <IconButton
                name="expand"
                label="Load more papers"
                size={38}
                loading={loadingMore}
                onPress={() => void fetchPapers(pagination.page + 1, true)}
              />
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchCard: {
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
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Lumina.text,
    paddingVertical: 0,
  },
  categoryRow: {
    gap: 6,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    paddingVertical: 6,
    paddingHorizontal: 11,
  },
  categoryCardActive: {
    backgroundColor: Lumina.primary,
    borderColor: Lumina.primary,
  },
  categoryEmoji: {
    fontSize: 13,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Lumina.textStrong,
  },
  categoryLabelActive: {
    color: Lumina.onPrimary,
  },
  filterPanel: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 10,
  },
  filterPanelHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  filterPanelTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  filterToggle: {
    fontSize: 13,
    fontWeight: '800',
    color: Lumina.primary,
  },
  filterHint: {
    fontSize: 12,
    color: Lumina.textMuted,
    lineHeight: 17,
  },
  filterBlocks: {
    gap: 12,
  },
  filterBlock: {
    gap: 8,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: Lumina.textSecondary,
    textTransform: 'uppercase',
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Lumina.surfaceLow,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: {
    backgroundColor: Lumina.primaryContainer,
    borderColor: Lumina.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Lumina.textSecondary,
  },
  chipTextActive: {
    color: Lumina.onPrimaryContainer,
    fontWeight: '800',
  },
  stepBlock: {
    gap: 8,
  },
  stepHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Lumina.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: Lumina.primary,
  },
  stepDotText: {
    fontSize: 10,
    fontWeight: '800',
    color: Lumina.primary,
  },
  stepDotTextDone: {
    color: Lumina.onPrimary,
  },
  optionalTag: {
    fontSize: 10,
    fontWeight: '700',
    color: Lumina.textMuted,
    backgroundColor: Lumina.surfaceLow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  nextHint: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Lumina.surfaceDim,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: Lumina.surfaceLow,
  },
  nextHintText: {
    fontSize: 12,
    fontWeight: '600',
    color: Lumina.textSecondary,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -8,
    marginBottom: 4,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: Lumina.textMuted,
  },
  updatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  updatingText: {
    fontSize: 11,
    fontWeight: '700',
    color: Lumina.primary,
  },
  dimmed: {
    opacity: 0.45,
  },
  filterPanelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterPanelActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  filterReset: {
    fontSize: 13,
    fontWeight: '700',
    color: Lumina.textSecondary,
  },
  countBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: Lumina.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Lumina.onPrimary,
  },
  skeletonBar: {
    height: 10,
    borderRadius: 5,
    backgroundColor: Lumina.surfaceHigh,
  },
  skeletonChip: {
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Lumina.surfaceHigh,
  },
  skeletonIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Lumina.surfaceHigh,
  },
  emptyCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: Spacing.three,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Lumina.textStrong,
  },
  emptySub: {
    fontSize: 12,
    color: Lumina.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: PAPER_GAP,
  },
  paperTile: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    borderTopWidth: 3,
    borderTopColor: Lumina.primary,
    padding: 10,
    gap: 4,
  },
  paperTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  yearBadge: {
    backgroundColor: Lumina.primaryContainer,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  yearBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Lumina.onPrimaryContainer,
  },
  fileSize: {
    marginLeft: 'auto',
    fontSize: 10,
    fontWeight: '600',
    color: Lumina.textMuted,
  },
  paperTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Lumina.textStrong,
    lineHeight: 17,
  },
  subjectText: {
    fontSize: 11,
    fontWeight: '700',
    color: Lumina.tertiary,
  },
  paperMeta: {
    fontSize: 10,
    color: Lumina.textSecondary,
  },
  scopeText: {
    fontSize: 10,
    fontWeight: '600',
    color: Lumina.primary,
  },
  tileActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 'auto',
    paddingTop: 6,
  },
  loadMoreRow: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 4,
  },
});
