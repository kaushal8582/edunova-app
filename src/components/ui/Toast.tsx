import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Lumina, Radius, Spacing } from '@/constants/theme';

export type ToastType = 'error' | 'success' | 'info' | 'warning';

type ToastItem = {
  id: string;
  type: ToastType;
  message: string;
};

type ToastApi = {
  show: (input: { type?: ToastType; message: string; durationMs?: number }) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  warning: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const COLORS: Record<ToastType, { bg: string; fg: string; border: string }> = {
  error: { bg: Lumina.dangerContainer, fg: Lumina.danger, border: Lumina.danger },
  success: { bg: Lumina.successContainer, fg: Lumina.success, border: Lumina.success },
  warning: { bg: Lumina.warningContainer, fg: '#b45309', border: Lumina.warning },
  info: { bg: Lumina.primaryContainerAlt, fg: Lumina.primary, border: Lumina.primary },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const insets = useSafeAreaInsets();

  const dismiss = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const show = useCallback(
    (input: { type?: ToastType; message: string; durationMs?: number }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const item: ToastItem = {
        id,
        type: input.type ?? 'info',
        message: input.message,
      };
      setToasts((prev) => [...prev.slice(-2), item]);
      const duration = input.durationMs ?? 3200;
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
    },
    [dismiss]
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message) => show({ type: 'success', message }),
      error: (message) => show({ type: 'error', message }),
      info: (message) => show({ type: 'info', message }),
      warning: (message) => show({ type: 'warning', message }),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 8 }]}>
        {toasts.map((toast) => (
          <ToastCard key={toast.id} item={toast} onClose={() => dismiss(toast.id)} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const colors = COLORS[item.type];

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [opacity]);

  return (
    <Animated.View style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.border, opacity }]}>
      <Text style={[styles.message, { color: colors.fg }]}>{item.message}</Text>
      <Pressable onPress={onClose} hitSlop={8}>
        <Text style={[styles.close, { color: colors.fg }]}>✕</Text>
      </Pressable>
    </Animated.View>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    zIndex: 1000,
    gap: 8,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  message: {
    flex: 1,
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 18,
  },
  close: {
    fontWeight: '800',
    fontSize: 14,
  },
});
