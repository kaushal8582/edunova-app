import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useKeyboardScroll } from '@/components/ui/KeyboardFormScroll';

import { BRAND } from '@/constants/brand';
import { Lumina, Radius, Spacing } from '@/constants/theme';

export function AuthScreenShell({ children }: { children: ReactNode }) {
  return <View style={styles.shell}>{children}</View>;
}

export function BrandMark({
  compact = false,
  showPill = true,
}: {
  compact?: boolean;
  showPill?: boolean;
}) {
  return (
    <View style={styles.brandWrap}>
      <View style={[styles.logoCard, compact && styles.logoCardCompact]}>
        <Image
          source={BRAND.logo}
          style={compact ? styles.logoImageCompact : styles.logoImage}
          contentFit="contain"
          accessibilityLabel={`${BRAND.name} logo`}
        />
      </View>
      {!compact && showPill ? (
        <View style={styles.aiPill}>
          <Text style={styles.aiPillText}>✦  {BRAND.pill}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function AuthSegment({
  mode,
  onChange,
}: {
  mode: 'signin' | 'signup';
  onChange: (mode: 'signin' | 'signup') => void;
}) {
  return (
    <View style={styles.segment}>
      <Pressable
        onPress={() => onChange('signin')}
        style={[styles.segmentBtn, mode === 'signin' && styles.segmentBtnActive]}>
        <Text style={[styles.segmentLabel, mode === 'signin' && styles.segmentLabelActive]}>
          Sign In
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onChange('signup')}
        style={[styles.segmentBtn, mode === 'signup' && styles.segmentBtnActive]}>
        <Text style={[styles.segmentLabel, mode === 'signup' && styles.segmentLabelActive]}>
          Create Account
        </Text>
      </Pressable>
    </View>
  );
}

export function FieldLabel({
  children,
  required,
}: {
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <Text style={styles.fieldLabel}>
      {children}
      {required ? <Text style={styles.requiredMark}> *</Text> : null}
    </Text>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <Text style={styles.fieldError}>{message}</Text>;
}

export function AuthInput({
  left,
  right,
  containerStyle,
  onFocus,
  ...props
}: TextInputProps & {
  left?: ReactNode;
  right?: ReactNode;
  containerStyle?: ViewStyle;
}) {
  const keyboardScroll = useKeyboardScroll();

  return (
    <View style={[styles.inputWrap, containerStyle]}>
      {left ? <View style={styles.inputAddon}>{left}</View> : null}
      <TextInput
        placeholderTextColor={Lumina.textMuted}
        style={styles.input}
        autoCapitalize="none"
        {...props}
        onFocus={(event) => {
          onFocus?.(event);
          keyboardScroll?.onInputFocus(event.nativeEvent.target ?? null);
        }}
      />
      {right ? <View style={styles.inputAddon}>{right}</View> : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryBtn,
        (disabled || loading) && styles.primaryBtnDisabled,
        pressed && !disabled && !loading && { opacity: 0.92 },
      ]}>
      {loading ? (
        <ActivityIndicator color={Lumina.onPrimary} />
      ) : (
        <Text style={styles.primaryBtnText}>{label}  →</Text>
      )}
    </Pressable>
  );
}

export function SocialButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.socialBtn,
        disabled && { opacity: 0.55 },
        pressed && !disabled && { opacity: 0.9 },
      ]}>
      <Text style={styles.socialBtnText}>{label}</Text>
    </Pressable>
  );
}

/** @deprecated Prefer toast for API errors; FieldError for required-field only. */
export function ErrorBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function TrustCard() {
  return (
    <View style={styles.trustCard}>
      <View style={styles.trustRow}>
        <Text style={styles.trustStar}>★ 4.9/5 by 14k+ Aspirants</Text>
        <Text style={styles.trustSyllabus}>● 2025 Syllabus</Text>
      </View>
      <View style={styles.trustPills}>
        <View style={styles.trustPill}>
          <Text style={styles.trustPillText}>✓ AIIMS & IIT Question Bank</Text>
        </View>
        <View style={[styles.trustPill, styles.trustPillAlt]}>
          <Text style={[styles.trustPillText, { color: Lumina.onPrimaryContainer }]}>
            ◉ Adaptive Mock Engine
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: Lumina.background,
  },
  brandWrap: {
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  logoCard: {
    width: '100%',
    maxWidth: 280,
    height: 88,
    borderRadius: Radius.lg,
    backgroundColor: Lumina.surfaceLowest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: Lumina.primary,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  logoCardCompact: {
    width: 44,
    height: 44,
    maxWidth: 44,
    paddingHorizontal: 4,
    borderRadius: Radius.md,
  },
  logoImage: {
    width: '100%',
    height: 72,
  },
  logoImageCompact: {
    width: 36,
    height: 36,
  },
  aiPill: {
    backgroundColor: Lumina.primaryContainerAlt,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  aiPillText: {
    color: Lumina.primary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: Lumina.primaryContainer,
    borderRadius: Radius.md,
    padding: 4,
    marginBottom: Spacing.four,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Lumina.surfaceLowest,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentLabel: {
    color: Lumina.onPrimaryContainer,
    fontWeight: '600',
    fontSize: 14,
  },
  segmentLabelActive: {
    color: Lumina.primary,
  },
  fieldLabel: {
    color: Lumina.text,
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 8,
  },
  requiredMark: {
    color: Lumina.danger,
    fontWeight: '800',
  },
  fieldError: {
    color: Lumina.danger,
    fontSize: 12,
    fontWeight: '600',
    marginTop: -8,
    marginBottom: Spacing.three,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.outline,
    paddingHorizontal: 12,
    minHeight: 52,
    marginBottom: Spacing.three,
  },
  inputAddon: {
    marginHorizontal: 4,
  },
  input: {
    flex: 1,
    color: Lumina.text,
    fontSize: 15,
    paddingVertical: 12,
  },
  primaryBtn: {
    backgroundColor: Lumina.primary,
    borderRadius: Radius.md,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: Lumina.onPrimary,
    fontWeight: '700',
    fontSize: 16,
  },
  socialBtn: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Lumina.outline,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  socialBtnText: {
    color: Lumina.text,
    fontWeight: '600',
    fontSize: 14,
  },
  errorBanner: {
    backgroundColor: Lumina.dangerContainer,
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: Spacing.three,
  },
  errorText: {
    color: Lumina.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  trustCard: {
    backgroundColor: Lumina.surfaceLow,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: 12,
    marginTop: Spacing.four,
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  trustStar: {
    color: Lumina.warning,
    fontWeight: '700',
    fontSize: 13,
  },
  trustSyllabus: {
    color: Lumina.success,
    fontWeight: '700',
    fontSize: 13,
  },
  trustPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trustPill: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  trustPillAlt: {
    backgroundColor: Lumina.primaryContainerAlt,
  },
  trustPillText: {
    color: Lumina.tertiary,
    fontSize: 11,
    fontWeight: '700',
  },
});
