import { apiRequest } from './client';

export type AnnotationColor = 'yellow' | 'green' | 'blue' | 'pink' | 'orange' | 'purple' | string;

export type Annotation = {
  id: string;
  bookId: string;
  bookVersionId: string;
  chapterId?: string | null;
  format: 'PDF' | 'EPUB';
  selectedText: string;
  color: string;
  note?: string | null;
  anchor: {
    page?: number;
    startOffset?: number;
    endOffset?: number;
    rectangles?: Array<{ x: number; y: number; width: number; height: number }>;
  };
  createdAt: string;
};

export async function listAnnotations(bookId: string) {
  return apiRequest<{ annotations: Annotation[] }>(`/api/v1/me/books/${bookId}/annotations`, {
    auth: true,
  });
}

export async function createAnnotation(
  bookId: string,
  input: {
    bookVersionId: string;
    chapterId?: string;
    format: 'PDF' | 'EPUB';
    selectedText: string;
    color: AnnotationColor;
    note?: string;
    anchor: Annotation['anchor'];
  }
) {
  return apiRequest<Annotation>(`/api/v1/me/books/${bookId}/annotations`, {
    method: 'POST',
    body: { ...input, anchorSchemaVersion: 1 },
    auth: true,
  });
}
