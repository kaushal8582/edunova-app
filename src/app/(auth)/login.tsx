import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import {
  AuthInput,
  AuthScreenShell,
  BrandMark,
  FieldError,
  FieldLabel,
  PrimaryButton,
} from '@/components/auth/AuthUI';
import { KeyboardFormScroll } from '@/components/ui/KeyboardFormScroll';
import { useToast } from '@/components/ui/Toast';
import { BRAND } from '@/constants/brand';
import { Lumina, Spacing } from '@/constants/theme';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const onSubmit = async () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) next.email = 'Email is required';
    if (!password) next.password = 'Password is required';
    setFieldErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Unable to sign in.';
      if (msg.toLowerCase().includes('verif')) {
        router.push({ pathname: '/(auth)/verify-email', params: { email: email.trim() } });
        toast.info('Please verify your email to continue.');
        return;
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreenShell>
      <KeyboardFormScroll
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 },
        ]}>
          <View style={styles.form}>
            <BrandMark showPill={false} />

            <Text style={styles.headline}>Welcome back</Text>
            <Text style={styles.subhead}>{BRAND.tagline}</Text>

            <FieldLabel required>Email</FieldLabel>
            <AuthInput
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined }));
              }}
              placeholder="you@email.com"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <FieldError message={fieldErrors.email} />

            <FieldLabel required>Password</FieldLabel>
            <AuthInput
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined }));
              }}
              placeholder="Enter your password"
              secureTextEntry={!showPassword}
              autoComplete="password"
              textContentType="password"
              right={
                <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  <Text style={styles.eye}>{showPassword ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
            />
            <FieldError message={fieldErrors.password} />

            <View style={styles.forgotRow}>
              <Link href="/(auth)/forgot-password" style={styles.forgot}>
                Forgot password?
              </Link>
            </View>

            <PrimaryButton label="Sign in" onPress={onSubmit} loading={loading} />

            <Text style={styles.footer}>
              Don&apos;t have an account?{' '}
              <Text style={styles.footerLink} onPress={() => router.push('/(auth)/register')}>
                Create account
              </Text>
            </Text>
          </View>
      </KeyboardFormScroll>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
  },
  form: {
    width: '100%',
    maxWidth: 400,
    paddingHorizontal: Spacing.four,
  },
  headline: {
    fontSize: 28,
    fontWeight: '800',
    color: Lumina.textStrong,
    textAlign: 'center',
    marginBottom: 6,
  },
  subhead: {
    color: Lumina.textSecondary,
    textAlign: 'center',
    fontSize: 14,
    marginBottom: Spacing.five,
  },
  eye: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: Spacing.two,
  },
  forgot: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  footer: {
    textAlign: 'center',
    marginTop: Spacing.four,
    color: Lumina.textSecondary,
    fontSize: 14,
  },
  footerLink: {
    color: Lumina.primary,
    fontWeight: '800',
  },
});
