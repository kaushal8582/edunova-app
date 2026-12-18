import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Lumina, Radius } from '@/constants/theme';

/** One name → SF Symbol (iOS) + Material Symbol (Android/web). Add new icons here. */
const ICONS = {
  download: { sf: 'arrow.down.circle', md: 'download' },
  view: { sf: 'eye', md: 'visibility' },
  play: { sf: 'play.fill', md: 'play_arrow' },
  sparkles: { sf: 'sparkles', md: 'auto_awesome' },
  filter: { sf: 'slider.horizontal.3', md: 'tune' },
  search: { sf: 'magnifyingglass', md: 'search' },
  refresh: { sf: 'arrow.clockwise', md: 'refresh' },
  close: { sf: 'xmark', md: 'close' },
  chevronRight: { sf: 'chevron.right', md: 'chevron_right' },
  back: { sf: 'chevron.left', md: 'arrow_back' },
  expand: { sf: 'chevron.down', md: 'expand_more' },
  collapse: { sf: 'chevron.up', md: 'expand_less' },
  reset: { sf: 'arrow.counterclockwise', md: 'restart_alt' },
  book: { sf: 'book', md: 'menu_book' },
  doc: { sf: 'doc.text', md: 'description' },
  cloud: { sf: 'icloud', md: 'cloud' },
  check: { sf: 'checkmark.circle.fill', md: 'check_circle' },
  calendar: { sf: 'calendar', md: 'calendar_today' },
  bell: { sf: 'bell', md: 'notifications' },
  personAdd: { sf: 'person.badge.plus', md: 'person_add' },
} as const satisfies Record<string, { sf: SFSymbol; md: AndroidSymbol }>;

export type AppIconName = keyof typeof ICONS;

export function AppIcon({
  name,
  size = 20,
  color = Lumina.text,
  style,
}: {
  name: AppIconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const icon = ICONS[name];
  return (
    <SymbolView
      name={{ ios: icon.sf, android: icon.md, web: icon.md }}
      size={size}
      tintColor={color}
      style={style}
    />
  );
}

type IconButtonVariant = 'primary' | 'soft' | 'plain';

/** Round icon-only action. Always pass `label` for accessibility. */
export function IconButton({
  name,
  label,
  onPress,
  variant = 'soft',
  size = 36,
  iconSize,
  loading = false,
  disabled = false,
  style,
}: {
  name: AppIconName;
  label: string;
  onPress: () => void;
  variant?: IconButtonVariant;
  size?: number;
  iconSize?: number;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const color =
    variant === 'primary' ? Lumina.onPrimary : variant === 'soft' ? Lumina.primary : Lumina.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'primary' && styles.primary,
        variant === 'soft' && styles.soft,
        (pressed || disabled) && styles.pressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <AppIcon name={name} size={iconSize ?? Math.round(size * 0.5)} color={color} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: Lumina.primary,
  },
  soft: {
    backgroundColor: Lumina.primaryContainerAlt,
    borderRadius: Radius.full,
  },
  pressed: {
    opacity: 0.55,
  },
});
