import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { io, type Socket } from 'socket.io-client';

import { getApiBaseUrl, getCurrentAccessToken, resolveMediaUrl } from '@/api/client';
import {
  formatDurationMs,
  getQuizAttempt,
  saveQuizAnswer,
  submitQuizAttempt,
  type QuizAttemptSessionResponse,
  type QuizLanguage,
} from '@/api/quiz';
import { AppIcon } from '@/components/ui/AppIcon';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius } from '@/constants/theme';

export default function QuizAttemptPlayerScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const toast = useToast();
  const [session, setSession] = useState<QuizAttemptSessionResponse | null>(null);
  const [language, setLanguage] = useState<QuizLanguage>('en');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<
    Record<string, { selectedOptionId: string | null; isMarkedForReview: boolean }>
  >({});
  const [remainingMs, setRemainingMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const deadlineTsRef = useRef<number>(0);
  const prevQuestionIdRef = useRef<string | null>(null);
  const submittedRef = useRef(false);

  const navigateToResult = useCallback(() => {
    if (submittedRef.current || !attemptId) return;
    submittedRef.current = true;
    router.replace(`/quiz/attempt/${attemptId}/result`);
  }, [attemptId]);

  // Load attempt session
  useEffect(() => {
    if (!attemptId) return;
    let active = true;
    setLoading(true);
    getQuizAttempt(attemptId)
      .then((data) => {
        if (!active) return;
        if (data.attempt.status !== 'IN_PROGRESS') {
          navigateToResult();
          return;
        }
        setSession(data);
        setLanguage(data.attempt.selectedLanguage ?? data.set.defaultLanguage ?? 'en');
        deadlineTsRef.current = Date.now() + Math.max(0, data.attempt.remainingMs);
        setRemainingMs(Math.max(0, data.attempt.remainingMs));
        const map: Record<string, { selectedOptionId: string | null; isMarkedForReview: boolean }> =
          {};
        for (const a of data.answers) {
          map[a.questionId] = {
            selectedOptionId: a.selectedOptionId,
            isMarkedForReview: a.isMarkedForReview,
          };
        }
        setAnswers(map);
      })
      .catch((e) => {
        toast.show({
          type: 'error',
          message: e instanceof Error ? e.message : 'Failed to load quiz attempt',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId, navigateToResult, toast]);

  // Local 1s countdown synced against server remainingMs / deadline
  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => {
      const left = Math.max(0, deadlineTsRef.current - Date.now());
      setRemainingMs(left);
      if (left <= 0 && !submittedRef.current) {
        clearInterval(id);
        void submitQuizAttempt(session.attempt.id)
          .catch(() => undefined)
          .finally(() => navigateToResult());
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session, navigateToResult]);

  // Socket.IO connection + heartbeat + auto-submit listener
  useEffect(() => {
    if (!session || !attemptId) return;
    const token = getCurrentAccessToken();
    if (!token) return;

    const socket = io(getApiBaseUrl(), {
      transports: ['websocket'],
      auth: { token },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('quiz:join', { attemptId });
      const q = session.questions[currentIdx];
      if (q) {
        prevQuestionIdRef.current = q.id;
        socket.emit('question:opened', {
          attemptId,
          questionId: q.id,
          eventId: `open-${q.id}-${Date.now()}`,
        });
      }
    });

    socket.on('quiz:timer-sync', (payload: { remainingMs?: number }) => {
      if (typeof payload?.remainingMs === 'number') {
        deadlineTsRef.current = Date.now() + Math.max(0, payload.remainingMs);
        setRemainingMs(Math.max(0, payload.remainingMs));
      }
    });

    socket.on('quiz:deadline-warning', (payload: { message?: string }) => {
      toast.show({
        type: 'info',
        message: payload?.message || 'Quiz is about to close!',
      });
    });

    socket.on('quiz:auto-submit', () => {
      toast.show({ type: 'info', message: 'Time is up! Quiz auto-submitted.' });
      navigateToResult();
    });

    const hb = setInterval(() => {
      if (socket.connected) {
        socket.emit('quiz:heartbeat', {
          attemptId,
          questionId: prevQuestionIdRef.current ?? undefined,
        });
      }
    }, 15_000);

    return () => {
      clearInterval(hb);
      if (prevQuestionIdRef.current && socket.connected) {
        socket.emit('question:closed', {
          attemptId,
          questionId: prevQuestionIdRef.current,
          eventId: `close-${prevQuestionIdRef.current}-${Date.now()}`,
        });
      }
      socket.disconnect();
      socketRef.current = null;
    };
  }, [session, attemptId, navigateToResult, toast]);

  // Track question transitions
  useEffect(() => {
    if (!session || !attemptId) return;
    const q = session.questions[currentIdx];
    if (!q || prevQuestionIdRef.current === q.id) return;
    const sock = socketRef.current;
    if (sock?.connected) {
      if (prevQuestionIdRef.current) {
        sock.emit('question:closed', {
          attemptId,
          questionId: prevQuestionIdRef.current,
          eventId: `close-${prevQuestionIdRef.current}-${Date.now()}`,
        });
      }
      sock.emit('question:opened', {
        attemptId,
        questionId: q.id,
        eventId: `open-${q.id}-${Date.now()}`,
      });
    }
    prevQuestionIdRef.current = q.id;
  }, [currentIdx, session, attemptId]);

  const currentQuestion = session?.questions[currentIdx] ?? null;
  const currentAns = currentQuestion
    ? answers[currentQuestion.id] ?? { selectedOptionId: null, isMarkedForReview: false }
    : { selectedOptionId: null, isMarkedForReview: false };

  const handleSelectOption = async (optionId: string | null) => {
    if (!currentQuestion || !attemptId) return;
    const next = { ...currentAns, selectedOptionId: optionId };
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: next }));
    try {
      await saveQuizAnswer(attemptId, currentQuestion.id, { selectedOptionId: optionId });
      socketRef.current?.emit('answer:updated', {
        attemptId,
        questionId: currentQuestion.id,
        selectedOptionId: optionId,
      });
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Failed to save answer',
      });
    }
  };

  const handleToggleReview = async () => {
    if (!currentQuestion || !attemptId) return;
    const nextFlag = !currentAns.isMarkedForReview;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: { ...currentAns, isMarkedForReview: nextFlag },
    }));
    try {
      await saveQuizAnswer(attemptId, currentQuestion.id, { isMarkedForReview: nextFlag });
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Failed to update review flag',
      });
    }
  };

  const doSubmit = async () => {
    if (!attemptId || submitting) return;
    setSubmitting(true);
    try {
      await submitQuizAttempt(attemptId);
      navigateToResult();
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Failed to submit quiz',
      });
      setSubmitting(false);
    }
  };

  const confirmSubmit = () => {
    const answeredCount = Object.values(answers).filter((a) => Boolean(a.selectedOptionId)).length;
    const total = session?.questions.length ?? 0;
    Alert.alert(
      'Submit Quiz?',
      `You have answered ${answeredCount} of ${total} questions. Once submitted, you cannot change your answers.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Submit', style: 'destructive', onPress: () => void doSubmit() },
      ]
    );
  };

  if (loading || !session || !currentQuestion) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const qText =
    (language === 'hi' ? currentQuestion.questionText.hi : currentQuestion.questionText.en) ||
    currentQuestion.resolvedQuestionText;
  const qImageUrl = resolveMediaUrl(currentQuestion.questionImage?.url);
  const lowTime = remainingMs <= 60_000;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <AppIcon name="close" size={20} color={Lumina.textStrong} />
        </Pressable>
        <View style={[styles.timerPill, lowTime && styles.timerPillDanger]}>
          <AppIcon
            name="calendar"
            size={13}
            color={lowTime ? '#b91c1c' : Lumina.onPrimaryContainer}
          />
          <Text style={[styles.timerText, lowTime && styles.timerTextDanger]}>
            {formatDurationMs(remainingMs)}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setLanguage((l) => (l === 'en' ? 'hi' : 'en'))}
            style={styles.langToggle}>
            <Text style={styles.langToggleText}>{language === 'en' ? 'EN' : 'हिं'}</Text>
          </Pressable>
          <Pressable
            onPress={confirmSubmit}
            disabled={submitting}
            style={styles.submitPill}>
            <Text style={styles.submitPillText}>{submitting ? '...' : 'Submit'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Question palette strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.paletteScroll}
        contentContainerStyle={styles.paletteRow}>
        {session.questions.map((q, idx) => {
          const a = answers[q.id];
          const isCurrent = idx === currentIdx;
          const isAnswered = Boolean(a?.selectedOptionId);
          const isReview = Boolean(a?.isMarkedForReview);
          return (
            <Pressable
              key={q.id}
              onPress={() => setCurrentIdx(idx)}
              style={[
                styles.palDot,
                isAnswered && styles.palDotAnswered,
                isReview && styles.palDotReview,
                isCurrent && styles.palDotCurrent,
              ]}>
              <Text
                style={[
                  styles.palDotText,
                  (isAnswered || isCurrent) && { color: Lumina.onPrimary },
                ]}>
                {idx + 1}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Question & Options */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body}>
        <View style={styles.qCard}>
          <View style={styles.qHeader}>
            <Text style={styles.qNum}>
              Question {currentIdx + 1} of {session.questions.length}
            </Text>
            <Text style={styles.qMarks}>
              +{currentQuestion.marks}
              {session.set.negativeMarkingEnabled ? ` / -${currentQuestion.negativeMarks}` : ''}
            </Text>
          </View>
          <Text style={styles.qText}>{qText}</Text>
          {qImageUrl ? (
            <Image
              source={{ uri: qImageUrl }}
              style={styles.qImage}
              contentFit="contain"
            />
          ) : null}
        </View>

        <View style={styles.optionsList}>
          {currentQuestion.options.map((opt, idx) => {
            const selected = currentAns.selectedOptionId === opt.optionId;
            const optText =
              (language === 'hi' ? opt.text.hi : opt.text.en) || opt.resolvedText;
            const optImg = resolveMediaUrl(opt.image?.url);
            const letter = String.fromCharCode(65 + idx);
            return (
              <Pressable
                key={opt.optionId}
                onPress={() => void handleSelectOption(opt.optionId)}
                style={[styles.optCard, selected && styles.optCardSelected]}>
                <View style={[styles.optBadge, selected && styles.optBadgeSelected]}>
                  <Text style={[styles.optBadgeText, selected && { color: Lumina.onPrimary }]}>
                    {letter}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  {optText ? (
                    <Text style={[styles.optText, selected && styles.optTextSelected]}>
                      {optText}
                    </Text>
                  ) : null}
                  {optImg ? (
                    <Image source={{ uri: optImg }} style={styles.optImg} contentFit="contain" />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.utilRow}>
          {session.set.allowMarkForReview ? (
            <Pressable onPress={() => void handleToggleReview()} style={styles.utilBtn}>
              <AppIcon
                name="sparkles"
                size={14}
                color={currentAns.isMarkedForReview ? '#d97706' : Lumina.textSecondary}
              />
              <Text style={styles.utilBtnText}>
                {currentAns.isMarkedForReview ? 'Marked for review' : 'Mark for review'}
              </Text>
            </Pressable>
          ) : null}
          {currentAns.selectedOptionId ? (
            <Pressable onPress={() => void handleSelectOption(null)} style={styles.utilBtn}>
              <AppIcon name="reset" size={14} color={Lumina.textSecondary} />
              <Text style={styles.utilBtnText}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.footer}>
        <Pressable
          onPress={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          disabled={currentIdx === 0}
          style={[styles.navBtn, currentIdx === 0 && { opacity: 0.4 }]}>
          <AppIcon name="back" size={14} color={Lumina.textStrong} />
          <Text style={styles.navBtnText}>Previous</Text>
        </Pressable>

        {currentIdx < session.questions.length - 1 ? (
          <Pressable
            onPress={() => setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))}
            style={styles.nextBtn}>
            <Text style={styles.nextBtnText}>Next</Text>
            <AppIcon name="chevronRight" size={14} color={Lumina.onPrimary} />
          </Pressable>
        ) : (
          <Pressable onPress={confirmSubmit} style={styles.nextBtn}>
            <Text style={styles.nextBtnText}>Finish & Submit</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Lumina.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Lumina.surfaceLowest,
    borderBottomWidth: 1,
    borderBottomColor: Lumina.surfaceDim,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Lumina.primaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  timerPillDanger: { backgroundColor: '#fee2e2' },
  timerText: { fontSize: 13, fontWeight: '800', color: Lumina.onPrimaryContainer },
  timerTextDanger: { color: '#b91c1c' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  langToggle: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    backgroundColor: Lumina.surfaceLow,
  },
  langToggleText: { fontSize: 12, fontWeight: '800', color: Lumina.primary },
  submitPill: {
    backgroundColor: Lumina.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  submitPillText: { fontSize: 12, fontWeight: '800', color: Lumina.onPrimary },
  paletteScroll: { maxHeight: 48, backgroundColor: Lumina.surfaceLowest },
  paletteRow: { paddingHorizontal: 14, alignItems: 'center', gap: 8 },
  palDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Lumina.surfaceLow,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
  },
  palDotAnswered: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  palDotReview: { borderColor: '#d97706', borderWidth: 2 },
  palDotCurrent: { backgroundColor: Lumina.primary, borderColor: Lumina.primary },
  palDotText: { fontSize: 12, fontWeight: '800', color: Lumina.textSecondary },
  body: { padding: 14, gap: 12, paddingBottom: 30 },
  qCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 14,
    gap: 10,
  },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qNum: { fontSize: 12, fontWeight: '800', color: Lumina.primary },
  qMarks: { fontSize: 11, fontWeight: '700', color: Lumina.textMuted },
  qText: { fontSize: 16, fontWeight: '700', color: Lumina.textStrong, lineHeight: 23 },
  qImage: { width: '100%', height: 180, borderRadius: Radius.md, backgroundColor: Lumina.surfaceLow },
  optionsList: { gap: 10 },
  optCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 12,
  },
  optCardSelected: {
    borderColor: Lumina.primary,
    backgroundColor: Lumina.primaryContainer,
  },
  optBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Lumina.surfaceLow,
  },
  optBadgeSelected: { backgroundColor: Lumina.primary },
  optBadgeText: { fontSize: 12, fontWeight: '800', color: Lumina.textSecondary },
  optText: { fontSize: 14, fontWeight: '600', color: Lumina.textStrong },
  optTextSelected: { color: Lumina.onPrimaryContainer },
  optImg: { width: '100%', height: 110, borderRadius: Radius.sm },
  utilRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  utilBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.md,
    backgroundColor: Lumina.surfaceLowest,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
  },
  utilBtnText: { fontSize: 12, fontWeight: '600', color: Lumina.textSecondary },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Lumina.surfaceLowest,
    borderTopWidth: 1,
    borderTopColor: Lumina.surfaceDim,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: Lumina.surfaceLow,
  },
  navBtnText: { fontSize: 13, fontWeight: '700', color: Lumina.textStrong },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: Lumina.primary,
  },
  nextBtnText: { fontSize: 13, fontWeight: '800', color: Lumina.onPrimary },
});
