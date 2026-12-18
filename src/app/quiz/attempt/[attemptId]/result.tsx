import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  formatDurationMs,
  getQuizResult,
  type StudentQuizResultResponse,
} from '@/api/quiz';
import { AppIcon, IconButton } from '@/components/ui/AppIcon';
import { Screen } from '@/components/ui/Screen';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius } from '@/constants/theme';

export default function QuizResultScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const toast = useToast();
  const [data, setData] = useState<StudentQuizResultResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!attemptId) return;
    getQuizResult(attemptId)
      .then(setData)
      .catch((e) =>
        toast.show({
          type: 'error',
          message: e instanceof Error ? e.message : 'Failed to load result',
        })
      )
      .finally(() => setLoading(false));
  }, [attemptId, toast]);

  return (
    <Screen
      title="Quiz Result"
      right={<IconButton name="back" label="Back" onPress={() => router.back()} />}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      ) : !data ? (
        <View style={styles.card}>
          <Text style={styles.muted}>Result not found.</Text>
        </View>
      ) : !data.available ? (
        <View style={styles.card}>
          <AppIcon name="check" size={28} color={Lumina.primary} />
          <Text style={styles.title}>Submitted Successfully</Text>
          <Text style={styles.muted}>
            {data.reason || 'Results are not yet available for this quiz.'}
          </Text>
          {data.availableAt ? (
            <Text style={styles.muted}>
              Available after: {new Date(data.availableAt).toLocaleString()}
            </Text>
          ) : null}
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.scoreCard}>
            <View style={[styles.passPill, !data.passed && styles.failPill]}>
              <Text style={[styles.passText, !data.passed && styles.failText]}>
                {data.passed ? 'PASSED' : 'NEEDS IMPROVEMENT'}
              </Text>
            </View>
            <Text style={styles.bigScore}>
              {data.obtainedMarks} / {data.totalMarks}
            </Text>
            <Text style={styles.subScore}>
              {data.percentage}% • Accuracy {data.accuracy}% • Time{' '}
              {formatDurationMs(data.totalTimeSpentMs ?? 0)}
            </Text>

            <View style={styles.countsRow}>
              <View style={styles.countBox}>
                <Text style={[styles.countVal, { color: '#16a34a' }]}>{data.correctCount}</Text>
                <Text style={styles.countLbl}>Correct</Text>
              </View>
              <View style={styles.countBox}>
                <Text style={[styles.countVal, { color: '#ef4444' }]}>{data.incorrectCount}</Text>
                <Text style={styles.countLbl}>Incorrect</Text>
              </View>
              <View style={styles.countBox}>
                <Text style={[styles.countVal, { color: Lumina.textSecondary }]}>
                  {data.skippedCount}
                </Text>
                <Text style={styles.countLbl}>Skipped</Text>
              </View>
            </View>

            {data.quizSetId ? (
              <Pressable
                style={styles.lbBtn}
                onPress={() => router.push(`/quiz/${data.quizSetId}/leaderboard`)}>
                <AppIcon name="sparkles" size={14} color={Lumina.onPrimary} />
                <Text style={styles.lbBtnText}>View Leaderboard</Text>
              </Pressable>
            ) : null}
          </View>

          {data.review && data.review.length > 0 ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionTitle}>Answer Review</Text>
              {data.review.map((q, idx) => (
                <View key={q.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.qNum}>Q{idx + 1}</Text>
                    <Text
                      style={[
                        styles.markBadge,
                        q.isCorrect === true
                          ? { color: '#16a34a' }
                          : q.isCorrect === false
                            ? { color: '#ef4444' }
                            : { color: Lumina.textMuted },
                      ]}>
                      {q.isCorrect === true
                        ? `+${q.marksAwarded}`
                        : q.isCorrect === false
                          ? `${q.marksAwarded}`
                          : 'Skipped'}
                    </Text>
                  </View>
                  <Text style={styles.qText}>
                    {q.resolvedQuestionText || q.questionText?.en || q.questionText?.hi || ''}
                  </Text>
                  {q.options.map((o) => {
                    const isCorrect = o.optionId === q.correctOptionId;
                    const isSelected = o.optionId === q.selectedOptionId;
                    return (
                      <View
                        key={o.optionId}
                        style={[
                          styles.optRow,
                          isCorrect && styles.optCorrect,
                          isSelected && !isCorrect && styles.optWrong,
                        ]}>
                        <Text style={styles.optText}>
                          {o.resolvedText || o.text?.en || o.text?.hi || ''}
                        </Text>
                        {isCorrect ? (
                          <AppIcon name="check" size={15} color="#16a34a" />
                        ) : isSelected ? (
                          <AppIcon name="close" size={15} color="#ef4444" />
                        ) : null}
                      </View>
                    );
                  })}
                  {q.resolvedExplanation || q.explanation?.en || q.explanation?.hi ? (
                    <View style={styles.expBox}>
                      <Text style={styles.expTitle}>Explanation</Text>
                      <Text style={styles.expText}>
                        {q.resolvedExplanation || q.explanation?.en || q.explanation?.hi}
                      </Text>
                    </View>
                  ) : null}
                </View>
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
    gap: 8,
  },
  scoreCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  passPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  failPill: { backgroundColor: '#fee2e2' },
  passText: { fontSize: 11, fontWeight: '800', color: '#166534' },
  failText: { color: '#b91c1c' },
  bigScore: { fontSize: 32, fontWeight: '900', color: Lumina.textStrong },
  subScore: { fontSize: 12, color: Lumina.textSecondary },
  countsRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 6 },
  countBox: {
    flex: 1,
    backgroundColor: Lumina.surfaceLow,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  countVal: { fontSize: 18, fontWeight: '800' },
  countLbl: { fontSize: 11, color: Lumina.textMuted },
  lbBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Lumina.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.full,
    marginTop: 6,
  },
  lbBtnText: { fontSize: 13, fontWeight: '800', color: Lumina.onPrimary },
  title: { fontSize: 17, fontWeight: '800', color: Lumina.textStrong },
  muted: { fontSize: 13, color: Lumina.textSecondary },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: Lumina.textStrong, marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qNum: { fontSize: 12, fontWeight: '800', color: Lumina.primary },
  markBadge: { fontSize: 12, fontWeight: '800' },
  qText: { fontSize: 14, fontWeight: '700', color: Lumina.textStrong },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: Radius.md,
    backgroundColor: Lumina.surfaceLow,
  },
  optCorrect: { backgroundColor: '#dcfce7' },
  optWrong: { backgroundColor: '#fee2e2' },
  optText: { flex: 1, fontSize: 13, color: Lumina.textStrong },
  expBox: {
    backgroundColor: Lumina.primaryContainer,
    borderRadius: Radius.md,
    padding: 10,
    gap: 2,
  },
  expTitle: { fontSize: 11, fontWeight: '800', color: Lumina.onPrimaryContainer },
  expText: { fontSize: 12, color: Lumina.onPrimaryContainer },
});
