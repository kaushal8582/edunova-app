import { apiRequest } from './client';

export type QuizLanguage = 'en' | 'hi';
export type QuizAvailabilityStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED';

export interface BilingualText {
  en?: string;
  hi?: string;
}

export interface QuizImageAsset {
  url: string;
  mimeType: string;
  sizeBytes?: number;
}

export interface StudentQuizSetItem {
  id: string;
  title: string;
  description?: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'MIXED';
  totalQuestions: number;
  totalMarks: number;
  passingMarks: number;
  positiveMarks: number;
  negativeMarkingEnabled: boolean;
  negativeMarks: number;
  maxAttempts: number;
  startAt: string;
  endAt: string;
  timezone: string;
  availabilityStatus: QuizAvailabilityStatus;
  remainingAvailabilityMs: number;
  allowMarkForReview: boolean;
  allowQuestionNavigation: boolean;
  allowAnswerReview: boolean;
  defaultLanguage: QuizLanguage;
  educationCategory?: { id: string; name: string } | null;
  authority?: { id: string; name: string; shortName?: string } | null;
  academicLevel?: { id: string; name: string } | null;
  subject?: { id: string; name: string } | null;
  subjects?: { id: string; name: string }[];
  isMixedSubjects?: boolean;
  hasJoined?: boolean;
  canJoin?: boolean;
  canStart?: boolean;
  myActiveAttemptId?: string | null;
}

export interface StudentAttemptSummary {
  id: string;
  attemptNumber: number;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED' | 'EXPIRED';
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  selectedLanguage: QuizLanguage;
  score: number | null;
  accuracy: number | null;
}

export interface StudentQuizSetDetailResponse extends StudentQuizSetItem {
  attemptPolicy: {
    maxAttempts: number;
    attemptsUsed: number;
    attemptsRemaining: number;
    allowQuestionNavigation: boolean;
    allowMarkForReview: boolean;
    allowAnswerReview: boolean;
    resultVisibility: string;
    answerReviewPolicy: string;
    explanationVisibility: string;
  };
  activeAttemptId: string | null;
  hasJoined: boolean;
  joinedAt: string | null;
  canJoin: boolean;
  canStart: boolean;
  attempts: StudentAttemptSummary[];
}

export interface StudentQuizOption {
  optionId: string;
  text: BilingualText;
  resolvedText: string;
  image: QuizImageAsset | null;
  order: number;
}

export interface StudentQuizQuestion {
  id: string;
  order: number;
  questionType: string;
  questionText: BilingualText;
  resolvedQuestionText: string;
  questionImage: QuizImageAsset | null;
  options: StudentQuizOption[];
  marks: number;
  negativeMarks: number;
  correctOptionId?: string;
  explanation?: BilingualText;
  resolvedExplanation?: string;
  explanationImage?: QuizImageAsset | null;
}

export interface StudentSavedAnswer {
  questionId: string;
  selectedOptionId: string | null;
  answerStatus: string;
  isMarkedForReview: boolean;
  totalTimeSpentMs: number;
}

export interface QuizAttemptSessionResponse {
  attempt: {
    id: string;
    quizSetId: string;
    attemptNumber: number;
    status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED' | 'EXPIRED';
    startedAt: string;
    deadlineAt: string;
    selectedLanguage: QuizLanguage;
    remainingMs: number;
  };
  set: {
    id: string;
    title: string;
    totalQuestions: number;
    totalMarks: number;
    positiveMarks: number;
    negativeMarkingEnabled: boolean;
    negativeMarks: number;
    allowMarkForReview: boolean;
    allowQuestionNavigation: boolean;
    defaultLanguage: QuizLanguage;
    endAt: string;
  };
  questions: StudentQuizQuestion[];
  answers: StudentSavedAnswer[];
}

export interface StudentQuizResultResponse {
  available: boolean;
  reason?: string;
  availableAt?: string;
  attemptId: string;
  quizSetId?: string;
  quizSetTitle?: string;
  attemptNumber?: number;
  status: string;
  submittedAt: string | null;
  totalMarks?: number;
  obtainedMarks?: number;
  passingMarks?: number;
  percentage?: number;
  correctCount?: number;
  incorrectCount?: number;
  skippedCount?: number;
  accuracy?: number;
  totalTimeSpentMs?: number;
  passed?: boolean;
  review?: (StudentQuizQuestion & {
    selectedOptionId: string | null;
    isCorrect: boolean | null;
    marksAwarded: number;
    isMarkedForReview: boolean;
    totalTimeSpentMs: number;
  })[] | null;
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  studentName: string;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  accuracy: number;
  totalTimeSpentMs: number;
  submittedAt: string;
}

export async function listStudentQuizSets(params: {
  availability?: QuizAvailabilityStatus;
  search?: string;
  page?: number;
  limit?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.availability) qs.set('availability', params.availability);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  qs.set('page', String(params.page ?? 1));
  qs.set('limit', String(params.limit ?? 30));
  return apiRequest<{
    items: StudentQuizSetItem[];
    total: number;
    page: number;
    limit: number;
  }>(`/api/v1/student/quiz-sets?${qs.toString()}`);
}

export async function getStudentQuizSet(setId: string) {
  return apiRequest<StudentQuizSetDetailResponse>(`/api/v1/student/quiz-sets/${setId}`);
}

export async function joinQuizSet(setId: string) {
  return apiRequest<{
    quizSetId: string;
    hasJoined: boolean;
    joinedAt: string;
    created: boolean;
    availabilityStatus: QuizAvailabilityStatus;
    canStart: boolean;
  }>(`/api/v1/student/quiz-sets/${setId}/join`, {
    method: 'POST',
  });
}

export async function startQuizAttempt(setId: string, language: QuizLanguage = 'en') {
  return apiRequest<QuizAttemptSessionResponse>(`/api/v1/student/quiz-sets/${setId}/start`, {
    method: 'POST',
    body: { language },
  });
}

export async function getQuizAttempt(attemptId: string, language?: QuizLanguage) {
  const qs = language ? `?language=${language}` : '';
  return apiRequest<QuizAttemptSessionResponse>(`/api/v1/student/quiz-attempts/${attemptId}${qs}`);
}

export async function saveQuizAnswer(
  attemptId: string,
  questionId: string,
  body: { selectedOptionId?: string | null; isMarkedForReview?: boolean }
) {
  return apiRequest<StudentSavedAnswer>(
    `/api/v1/student/quiz-attempts/${attemptId}/answers/${questionId}`,
    {
      method: 'PUT',
      body,
    }
  );
}

export async function submitQuizAttempt(attemptId: string) {
  return apiRequest<{
    attemptId: string;
    status: string;
    submittedAt: string;
  }>(`/api/v1/student/quiz-attempts/${attemptId}/submit`, {
    method: 'POST',
  });
}

export async function getQuizResult(attemptId: string, language?: QuizLanguage) {
  const qs = language ? `?language=${language}` : '';
  return apiRequest<StudentQuizResultResponse>(
    `/api/v1/student/quiz-attempts/${attemptId}/result${qs}`
  );
}

export async function getQuizSetLeaderboard(setId: string, page = 1, limit = 50) {
  return apiRequest<{
    items: LeaderboardEntry[];
    total: number;
    page: number;
    limit: number;
  }>(`/api/v1/student/quiz-sets/${setId}/leaderboard?page=${page}&limit=${limit}`);
}

export function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
