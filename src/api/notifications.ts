import { apiRequest } from './client';

export type InAppNotificationType = 'QUIZ_START_REMINDER' | 'QUIZ_JOINED' | 'GENERIC';

export interface InAppNotification {
  id: string;
  type: InAppNotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  channel: string;
  readAt: string | null;
  createdAt: string;
}

export async function listNotifications(params: {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
} = {}) {
  const qs = new URLSearchParams();
  qs.set('page', String(params.page ?? 1));
  qs.set('limit', String(params.limit ?? 30));
  if (params.unreadOnly) qs.set('unreadOnly', 'true');
  return apiRequest<{
    items: InAppNotification[];
    unreadCount: number;
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/v1/me/notifications?${qs.toString()}`);
}

export async function getUnreadNotificationCount() {
  return apiRequest<{ unreadCount: number }>('/api/v1/me/notifications/unread-count');
}

export async function markNotificationRead(notificationId: string) {
  return apiRequest<InAppNotification>(`/api/v1/me/notifications/${notificationId}/read`, {
    method: 'POST',
  });
}

export async function markAllNotificationsRead() {
  return apiRequest<{ updated: number }>('/api/v1/me/notifications/read-all', {
    method: 'POST',
  });
}
