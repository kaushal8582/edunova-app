import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  formatDurationMs,
  getStudentQuizSet,
  joinQuizSet,
  startQuizAttempt,
  type QuizLanguage,
  type StudentQuizSetDetailResponse,
} from '@/api/quiz';
import { AppIcon, IconButton } from '@/components/ui/AppIcon';
import { Screen } from '@/components/ui/Screen';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius } from '@/constants/theme';

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function QuizSetDetailScreen() {
  const { setId } = useLocalSearchParams<{ setId: string }>();
  const toast = useToast();
  const [detail, setDetail] = useState<StudentQuizSetDetailResponse | null>(null);
  const [language, setLanguage] = useState<QuizLanguage>('en');
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [joining, setJoining] = useState(false);

  const load = useCallback(async () => {
    if (!setId) return;
    setLoading(true);
    try {
      const data = await getStudentQuizSet(setId);
      setDetail(data);
      setLanguage(data.defaultLanguage ?? 'en');
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Failed to load quiz details',
      });
    } finally {
      setLoading(false);
    }
  }, [setId, toast]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const handleJoin = async () => {
    if (!detail || !setId) return;
    setJoining(true);
    try {
      const res = await joinQuizSet(setId);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              hasJoined: true,
              joinedAt: res.joinedAt,
              canJoin: false,
              canStart: res.canStart,
            }
          : prev
      );
      toast.show({
        type: 'success',
        message:
          detail.availabilityStatus === 'UPCOMING'
            ? 'Joined. We’ll remind you 5 minutes before start.'
            : 'Joined. You can start the quiz now.',
      });
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Could not join quiz',
      });
    } finally {
      setJoining(false);
    }
  };

  const handleStartOrResume = async () => {
    if (!detail || !setId) return;
    if (detail.activeAttemptId) {
      router.push(`/quiz/attempt/${detail.activeAttemptId}`);
      return;
    }
    if (!detail.hasJoined) {
      toast.show({ type: 'info', message: 'Join this quiz first, then start your attempt.' });
      return;
    }
    setStarting(true);
    try {
      const session = await startQuizAttempt(setId, language);
      router.push(`/quiz/attempt/${session.attempt.id}`);
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Could not start quiz',
      });
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen
      title="Quiz Details"
      right={<IconButton name="back" label="Back" onPress={() => router.back()} />}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      ) : !detail ? (
        <View style={styles.card}>
          <Text style={styles.emptyText}>Quiz set not found.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.pill}>
                <Text style={styles.pillText}>{detail.availabilityStatus}</Text>
              </View>
              <Text style={styles.diffText}>{detail.difficulty}</Text>
            </View>
            <Text style={styles.title}>{detail.title}</Text>
            {detail.description ? <Text style={styles.desc}>{detail.description}</Text> : null}

            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statVal}>{detail.totalQuestions}</Text>
                <Text style={styles.statLbl}>Questions</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statVal}>{detail.totalMarks}</Text>
                <Text style={styles.statLbl}>Total Marks</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statVal}>+{detail.positiveMarks}</Text>
                <Text style={styles.statLbl}>Correct</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statVal}>
                  {detail.negativeMarkingEnabled ? `-${detail.negativeMarks}` : '0'}
                </Text>
                <Text style={styles.statLbl}>Negative</Text>
              </View>
            </View>
          </View>

          <View style={styles.warningCard}>
            <AppIcon name="calendar" size={16} color="#92400e" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.warningTitle}>Fixed Closing Time</Text>
              <Text style={styles.warningBody}>
                Window: {formatDateTime(detail.startAt)} → {formatDateTime(detail.endAt)}. All
                attempts automatically submit at the fixed end time.
              </Text>
              {detail.availabilityStatus === 'LIVE' && detail.remainingAvailabilityMs > 0 ? (
                <Text style={styles.warningCountdown}>
                  Remaining: {formatDurationMs(detail.remainingAvailabilityMs)}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Language</Text>
            <View style={styles.langRow}>
              {(['en', 'hi'] as QuizLanguage[]).map((lang) => {
                const active = language === lang;
                return (
                  <Pressable
                    key={lang}
                    onPress={() => setLanguage(lang)}
                    style={[styles.langBtn, active && styles.langBtnActive]}>
                    <Text style={[styles.langText, active && styles.langTextActive]}>
                      {lang === 'en' ? 'English' : 'हिंदी (Hindi)'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.attemptsInfo}>
              Attempts used: {detail.attemptPolicy?.attemptsUsed ?? 0} /{' '}
              {detail.attemptPolicy?.maxAttempts ?? detail.maxAttempts}
            </Text>

            {detail.activeAttemptId ? (
              <Pressable style={styles.primaryBtn} onPress={handleStartOrResume}>
                <AppIcon name="play" size={15} color={Lumina.onPrimary} />
                <Text style={styles.primaryBtnText}>Resume Active Attempt</Text>
              </Pressable>
            ) : detail.canJoin ? (
              <Pressable
                style={[styles.primaryBtn, joining && { opacity: 0.7 }]}
                onPress={() => void handleJoin()}
                disabled={joining}>
                {joining ? (
                  <ActivityIndicator color={Lumina.onPrimary} size="small" />
                ) : (
                  <>
                    <AppIcon name="personAdd" size={15} color={Lumina.onPrimary} />
                    <Text style={styles.primaryBtnText}>
                      {detail.availabilityStatus === 'UPCOMING' ? 'Join Quiz' : 'Join & Get Ready'}
                    </Text>
                  </>
                )}
              </Pressable>
            ) : detail.canStart ? (
              <Pressable
                style={[styles.primaryBtn, starting && { opacity: 0.7 }]}
                onPress={() => void handleStartOrResume()}
                disabled={starting}>
                {starting ? (
                  <ActivityIndicator color={Lumina.onPrimary} size="small" />
                ) : (
                  <>
                    <AppIcon name="play" size={15} color={Lumina.onPrimary} />
                    <Text style={styles.primaryBtnText}>Start Quiz</Text>
                  </>
                )}
              </Pressable>
            ) : (
              <View style={styles.blockedBox}>
                <Text style={styles.blockedText}>
                  {detail.hasJoined && detail.availabilityStatus === 'UPCOMING'
                    ? 'You’re joined. The quiz opens at the start time — we’ll remind you 5 minutes before.'
                    : detail.availabilityStatus === 'UPCOMING'
                      ? 'This quiz has not opened yet. Join to get a reminder.'
                      : detail.availabilityStatus === 'COMPLETED'
                        ? 'This quiz window has closed.'
                        : 'Maximum attempts reached for this quiz.'}
                </Text>
              </View>
            )}

            {detail.hasJoined && !detail.activeAttemptId ? (
              <Text style={styles.joinedHint}>
                Joined{detail.joinedAt ? ` · ${formatDateTime(detail.joinedAt)}` : ''}
              </Text>
            ) : null}

            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.push(`/quiz/${setId}/leaderboard`)}>
              <AppIcon name="sparkles" size={15} color={Lumina.primary} />
              <Text style={styles.secondaryBtnText}>View Leaderboard</Text>
            </Pressable>
          </View>

          {detail.attempts.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Your Attempts</Text>
              {detail.attempts.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() =>
                    a.status === 'IN_PROGRESS'
                      ? router.push(`/quiz/attempt/${a.id}`)
                      : router.push(`/quiz/attempt/${a.id}/result`)
                  }
                  style={styles.attemptRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.attemptTitle}>Attempt #{a.attemptNumber}</Text>
                    <Text style={styles.attemptSub}>
                      {a.status} {a.score !== null ? `• Score: ${a.score}` : ''}
                    </Text>
                  </View>
                  <AppIcon name="chevronRight" size={15} color={Lumina.textMuted} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  content: { gap: 12, paddingBottom: 40 },
  card: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 14,
    gap: 10,
  },
  emptyText: { fontSize: 14, color: Lumina.textSecondary },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: {
    backgroundColor: Lumina.primaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: { fontSize: 10, fontWeight: '800', color: Lumina.onPrimaryContainer },
  diffText: { fontSize: 11, fontWeight: '700', color: Lumina.textMuted },
  title: { fontSize: 18, fontWeight: '800', color: Lumina.textStrong },
  desc: { fontSize: 13, color: Lumina.textSecondary, lineHeight: 19 },
  statsGrid: { flexDirection: 'row', gap: 8, marginTop: 4 },
  statBox: {
    flex: 1,
    backgroundColor: Lumina.surfaceLow,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: { fontSize: 15, fontWeight: '800', color: Lumina.textStrong },
  statLbl: { fontSize: 10, color: Lumina.textMuted, marginTop: 2 },
  warningCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#fef3c7',
    borderRadius: Radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  warningTitle: { fontSize: 13, fontWeight: '800', color: '#92400e' },
  warningBody: { fontSize: 12, color: '#78350f', lineHeight: 17 },
  warningCountdown: { fontSize: 12, fontWeight: '800', color: '#92400e', marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: Lumina.textStrong },
  langRow: { flexDirection: 'row', gap: 8 },
  langBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    alignItems: 'center',
    backgroundColor: Lumina.surfaceLow,
  },
  langBtnActive: {
    backgroundColor: Lumina.primaryContainer,
    borderColor: Lumina.primary,
  },
  langText: { fontSize: 13, fontWeight: '700', color: Lumina.textSecondary },
  langTextActive: { color: Lumina.primary },
  attemptsInfo: { fontSize: 12, color: Lumina.textMuted },
  joinedHint: { fontSize: 12, fontWeight: '600', color: Lumina.tertiary, textAlign: 'center' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Lumina.primary,
    paddingVertical: 13,
    borderRadius: Radius.lg,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '800', color: Lumina.onPrimary },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Lumina.surfaceLow,
    paddingVertical: 11,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: Lumina.primary },
  blockedBox: {
    backgroundColor: Lumina.surfaceLow,
    borderRadius: Radius.md,
    padding: 10,
  },
  blockedText: { fontSize: 12, color: Lumina.textSecondary, textAlign: 'center' },
  attemptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Lumina.surface,
  },
  attemptTitle: { fontSize: 13, fontWeight: '700', color: Lumina.textStrong },
  attemptSub: { fontSize: 11, color: Lumina.textMuted, marginTop: 2 },
});
