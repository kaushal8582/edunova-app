import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type InAppNotification,
} from '@/api/notifications';
import { AppIcon, IconButton } from '@/components/ui/AppIcon';
import { Screen } from '@/components/ui/Screen';
import { useToast } from '@/components/ui/Toast';
import { Lumina, Radius } from '@/constants/theme';

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function NotificationsScreen() {
  const toast = useToast();
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await listNotifications({ limit: 50 });
        setItems(res.items ?? []);
      } catch (e) {
        toast.show({
          type: 'error',
          message: e instanceof Error ? e.message : 'Failed to load notifications',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast]
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  const handleOpen = async (item: InAppNotification) => {
    try {
      if (!item.readAt) {
        await markNotificationRead(item.id);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n))
        );
      }
    } catch {
      // non-blocking
    }
    const quizSetId = typeof item.data?.quizSetId === 'string' ? item.data.quizSetId : null;
    if (quizSetId) {
      router.push(`/quiz/${quizSetId}`);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
      toast.show({ type: 'success', message: 'All notifications marked read' });
    } catch (e) {
      toast.show({
        type: 'error',
        message: e instanceof Error ? e.message : 'Could not mark all read',
      });
    }
  };

  return (
    <Screen
      title="Notifications"
      scroll={false}
      right={<IconButton name="back" label="Back" onPress={() => router.back()} />}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={Lumina.primary}
            />
          }>
          {items.length > 0 ? (
            <Pressable onPress={() => void handleMarkAll()} style={styles.markAll}>
              <Text style={styles.markAllText}>Mark all as read</Text>
            </Pressable>
          ) : null}

          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <AppIcon name="bell" size={22} color={Lumina.textMuted} />
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptyBody}>
                Join an upcoming quiz and we’ll remind you here 5 minutes before it starts.
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const unread = !item.readAt;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => void handleOpen(item)}
                  style={[styles.card, unread && styles.cardUnread]}>
                  <View style={styles.row}>
                    <View style={[styles.dot, unread ? styles.dotOn : styles.dotOff]} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.title}>{item.title}</Text>
                      <Text style={styles.body}>{item.body}</Text>
                      <Text style={styles.meta}>{formatWhen(item.createdAt)}</Text>
                    </View>
                    <AppIcon name="chevronRight" size={14} color={Lumina.textMuted} />
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  content: { gap: 10, paddingBottom: 40 },
  markAll: { alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 2 },
  markAllText: { fontSize: 12, fontWeight: '700', color: Lumina.primary },
  emptyCard: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: Lumina.textStrong },
  emptyBody: { fontSize: 13, color: Lumina.textSecondary, textAlign: 'center', lineHeight: 18 },
  card: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    padding: 12,
  },
  cardUnread: {
    backgroundColor: Lumina.primaryContainer,
    borderColor: '#c7d2fe',
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  dotOn: { backgroundColor: Lumina.primary },
  dotOff: { backgroundColor: Lumina.surfaceDim },
  title: { fontSize: 14, fontWeight: '800', color: Lumina.textStrong },
  body: { fontSize: 13, color: Lumina.textSecondary, lineHeight: 18 },
  meta: { fontSize: 11, color: Lumina.textMuted, marginTop: 2 },
});
