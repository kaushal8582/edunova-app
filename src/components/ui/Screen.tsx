import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { resolveMediaUrl } from '@/api/client';
import { getUnreadNotificationCount } from '@/api/notifications';
import { useAuth } from '@/auth/AuthContext';
import { Lumina, Radius, Spacing } from '@/constants/theme';

import { AppIcon } from './AppIcon';
import { useKeyboardHeight } from './KeyboardFormScroll';

export function Screen({
  title,
  children,
  scroll = true,
  contentStyle,
  right,
  compact = false,
}: {
  title: string;
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  right?: ReactNode;
  compact?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const { user, isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const initial =
    (user?.profile?.fullName || user?.email || 'S').trim().charAt(0).toUpperCase() || 'S';

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) {
        setUnreadCount(0);
        return;
      }
      let cancelled = false;
      void getUnreadNotificationCount()
        .then((res) => {
          if (!cancelled) setUnreadCount(res.unreadCount ?? 0);
        })
        .catch(() => {
          if (!cancelled) setUnreadCount(0);
        });
      return () => {
        cancelled = true;
      };
    }, [isAuthenticated])
  );

  const header = (
    <View
      style={[
        styles.header,
        compact && styles.headerCompact,
        { paddingTop: insets.top + (compact ? 4 : 8) },
      ]}>
      <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
      <View style={styles.headerRight}>
        {right}
        {isAuthenticated ? (
          <Pressable
            onPress={() => router.push('/notifications')}
            style={[styles.bell, compact && styles.iconCompact]}
            accessibilityLabel="Notifications">
            <AppIcon name="bell" size={compact ? 16 : 18} color={Lumina.textStrong} />
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        <View style={[styles.avatar, compact && styles.iconCompact]}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
      </View>
    </View>
  );

  if (!scroll) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.body, compact && styles.bodyCompact, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          compact && styles.scrollCompact,
          { paddingBottom: insets.bottom + 100 + keyboardHeight },
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  compact = false,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  return (
    <View style={[styles.sectionHead, compact && styles.sectionHeadCompact]}>
      <Text style={[styles.sectionTitle, compact && styles.sectionTitleCompact]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ProgressBar({
  value,
  color = Lumina.primary,
  track = Lumina.surface,
}: {
  value: number;
  color?: string;
  track?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={[styles.barTrack, { backgroundColor: track }]}>
      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

export function CoverPlaceholder({
  title,
  size = 56,
  coverUrl,
}: {
  title: string;
  size?: number;
  coverUrl?: string | null;
}) {
  const uri = resolveMediaUrl(coverUrl);
  const letter = title.trim().charAt(0).toUpperCase() || 'B';
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size * 1.3, borderRadius: Radius.sm }}
        contentFit="cover"
        accessibilityLabel={`${title} cover`}
      />
    );
  }
  return (
    <View style={[styles.cover, { width: size, height: size * 1.3, borderRadius: Radius.sm }]}>
      <Text style={styles.coverLetter}>{letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Lumina.background,
  },
  header: {
    paddingHorizontal: Spacing.four,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: Lumina.text,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Lumina.surfaceLowest,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Lumina.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Lumina.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Lumina.onPrimary,
    fontWeight: '800',
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.four,
  },
  scroll: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  headerCompact: {
    paddingHorizontal: Spacing.three,
    paddingBottom: 8,
  },
  titleCompact: {
    fontSize: 22,
  },
  iconCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  bodyCompact: {
    paddingHorizontal: Spacing.three,
  },
  scrollCompact: {
    paddingHorizontal: Spacing.three,
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.two,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Lumina.text,
  },
  sectionHeadCompact: {
    marginTop: 4,
  },
  sectionTitleCompact: {
    fontSize: 15,
  },
  sectionAction: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  barTrack: {
    height: 8,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  cover: {
    backgroundColor: Lumina.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverLetter: {
    color: Lumina.primary,
    fontWeight: '800',
    fontSize: 20,
  },
});
