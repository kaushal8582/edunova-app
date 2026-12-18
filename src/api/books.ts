import { apiRequest } from './client';

export type ViewerBook = {
  id: string;
  title: string;
  slug: string;
  subtitle?: string | null;
  description?: string | null;
  authors: string[];
  publisher?: string | null;
  language: string;
  cover?: { storageKey: string; url?: string | null; mimeType?: string | null } | null;
  categoryIds: string[];
  subjects: string[];
  tags: string[];
  educationLevels: string[];
  accessType: 'FREE' | 'PREMIUM' | 'RESTRICTED';
  status: string;
  currentVersionId?: string | null;
  publishedAt?: string | null;
};

export type ViewerChapter = {
  id: string;
  title: string;
  chapterNumber: number;
  order: number;
  level?: number;
};

export type ReadingProgress = {
  id: string;
  bookId: string;
  bookVersionId: string;
  format: 'PDF' | 'EPUB';
  position: {
    page?: number;
    offset?: number;
    cfi?: string;
    href?: string;
    progression?: number;
  };
  progressPercentage: number;
  lastReadAt: string;
  updatedAt: string;
};

export type BookCategory = {
  id: string;
  name: string;
  slug: string;
  status: string;
  displayOrder?: number;
};

export async function listBooks(params?: {
  search?: string;
  categoryId?: string;
  subject?: string;
  page?: number;
  limit?: number;
}) {
  const q = new URLSearchParams();
  if (params?.search) q.set('search', params.search);
  if (params?.categoryId) q.set('categoryId', params.categoryId);
  if (params?.subject) q.set('subject', params.subject);
  if (params?.page) q.set('page', String(params.page));
  if (params?.limit) q.set('limit', String(params.limit ?? 50));
  const qs = q.toString();
  return apiRequest<{
    items: ViewerBook[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/v1/books${qs ? `?${qs}` : ''}`, { auth: false });
}

export async function getBook(bookId: string) {
  return apiRequest<{
    book: ViewerBook;
    chapterCount: number;
    access: { allowed: boolean; reason?: string; accessType: string };
  }>(`/api/v1/books/${bookId}`, { auth: true });
}

export async function listBookChapters(bookId: string) {
  return apiRequest<{ chapters: ViewerChapter[] }>(`/api/v1/books/${bookId}/chapters`, {
    auth: true,
  });
}

export async function openBook(bookId: string, format: 'PDF' | 'EPUB' = 'PDF') {
  return apiRequest<{
    book: ViewerBook;
    version: { id: string; versionNumber: number; format: string };
    signedUrl: string;
    expiresInSeconds: number;
  }>(`/api/v1/books/${bookId}/open`, {
    method: 'POST',
    body: { format },
    auth: true,
  });
}

export async function openChapter(bookId: string, chapterId: string) {
  return apiRequest<{
    book: ViewerBook;
    chapter: ViewerChapter;
    signedUrl: string;
    expiresInSeconds: number;
  }>(`/api/v1/books/${bookId}/chapters/${chapterId}/open`, {
    method: 'POST',
    body: {},
    auth: true,
  });
}

export async function listRecentProgress() {
  return apiRequest<{ items: ReadingProgress[] }>('/api/v1/me/books/recent', { auth: true });
}

export async function listAllProgress() {
  return apiRequest<{ items: ReadingProgress[] }>('/api/v1/me/books/progress', { auth: true });
}

export async function upsertReadingProgress(
  bookId: string,
  input: {
    bookVersionId: string;
    format: 'PDF' | 'EPUB';
    progressPercentage: number;
    position: {
      page?: number;
      offset?: number;
      cfi?: string;
      href?: string;
      progression?: number;
    };
  }
) {
  return apiRequest<ReadingProgress>(`/api/v1/me/books/${bookId}/progress`, {
    method: 'PUT',
    body: input,
    auth: true,
  });
}

export async function listCategories() {
  return apiRequest<{ categories: BookCategory[] }>('/api/v1/categories', { auth: false });
}
