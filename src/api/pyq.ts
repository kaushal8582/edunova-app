import { apiRequest } from './client';

export type EducationCategoryName = 'SCHOOL' | 'COLLEGE' | 'PROFESSIONAL' | 'COMPETITIVE';

export interface PyqPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PyqCategoryOption {
  id: string;
  name: EducationCategoryName;
  label: string;
  description?: string;
}

export interface PyqAuthorityOption {
  id: string;
  name: string;
  shortName: string;
  type: string;
  educationCategoryId?: string;
}

export interface PyqInstitutionOption {
  id: string;
  name: string;
  institutionType: string;
  affiliatedAuthorityId?: string;
  city?: string;
  state?: string;
}

export interface PyqProgramOption {
  id: string;
  name: string;
  shortName?: string;
  durationYears?: number;
}

export interface PyqLevelOption {
  id: string;
  name: string;
  levelType: string;
  programId?: string;
}

export interface PyqSessionOption {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  programId?: string;
}

export interface PyqSubjectOption {
  id: string;
  name: string;
  code?: string;
  stream?: string;
  academicLevelId?: string;
  programId?: string;
}

export interface PyqFilterOptionsResponse {
  categories: PyqCategoryOption[];
  selectedCategory: EducationCategoryName | null;
  authorities: PyqAuthorityOption[];
  institutions: PyqInstitutionOption[];
  programs: PyqProgramOption[];
  academicLevels: PyqLevelOption[];
  academicSessions: PyqSessionOption[];
  streams: string[];
  subjects: PyqSubjectOption[];
  years: number[];
  examStages: string[];
  examSessions: string[];
  shifts: string[];
}

export interface StudentPyqPaper {
  id: string;
  title: string;
  description?: string;
  educationCategoryId?: string;
  educationCategory?: { id: string; name: EducationCategoryName; label: string } | null;
  authorityId?: string;
  authority?: { id: string; name: string; shortName: string; type: string } | null;
  institutionId?: string | null;
  institution?: { id: string; name: string; institutionType: string } | null;
  programId?: string;
  program?: { id: string; name: string; shortName?: string } | null;
  academicLevelId?: string;
  academicLevel?: { id: string; name: string; levelType: string } | null;
  academicSessionId?: string;
  academicSession?: { id: string; name: string; startYear: number; endYear: number } | null;
  subjectId?: string;
  subject?: { id: string; name: string; code?: string; stream?: string } | null;
  stream?: string;
  paperYear: number;
  examType?: string;
  examSession?: string;
  examStage?: string;
  examDate?: string;
  shift?: string;
  paperCode?: string;
  setCode?: string;
  language: string;
  totalMarks?: number;
  durationMinutes?: number;
  instructions?: string;
  originalFile: {
    storageProvider: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
    pageCount?: number;
  } | null;
  status: 'PUBLISHED';
  publishedAt?: string;
  createdAt?: string;
}

export interface PyqSignedFileResponse {
  url: string;
  expiresInSeconds: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

function qs(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  if (!entries.length) return '';
  return (
    '?' +
    entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&')
  );
}

export interface PyqFiltersParams {
  educationCategoryId?: string;
  authorityId?: string;
  institutionId?: string;
  programId?: string;
  academicLevelId?: string;
  academicSessionId?: string;
  stream?: string;
  subjectId?: string;
}

export interface ListPyqsParams extends PyqFiltersParams {
  page?: number;
  limit?: number;
  search?: string;
  paperYear?: number;
  examStage?: string;
  examSession?: string;
  shift?: string;
}

export function getPyqFilters(params: PyqFiltersParams = {}) {
  return apiRequest<PyqFilterOptionsResponse>(
    `/api/v1/pyqs/filters${qs(params as Record<string, string | number | undefined>)}`
  );
}

export function listPyqs(params: ListPyqsParams = {}) {
  return apiRequest<{ items: StudentPyqPaper[]; pagination: PyqPagination }>(
    `/api/v1/pyqs${qs(params as Record<string, string | number | undefined>)}`
  );
}

export function getPyqDetail(id: string) {
  return apiRequest<StudentPyqPaper>(`/api/v1/pyqs/${id}`);
}

export function getPyqViewUrl(id: string) {
  return apiRequest<PyqSignedFileResponse>(`/api/v1/pyqs/${id}/view`);
}

export function getPyqDownloadUrl(id: string) {
  return apiRequest<PyqSignedFileResponse>(`/api/v1/pyqs/${id}/download`);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
