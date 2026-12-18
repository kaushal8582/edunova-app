import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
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
import { useToast } from '@/components/ui/Toast';
import { BRAND } from '@/constants/brand';
import { Lumina, Spacing } from '@/constants/theme';

export default function VerifyEmailScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ email?: string }>();
  const { verifyEmail, resendVerification } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState(params.email ?? '');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; token?: string }>({});

  const onVerify = async () => {
    const next: { email?: string; token?: string } = {};
    if (!email.trim()) next.email = 'Email is required';
    if (token.trim().length < 4) next.token = 'Verification code is required';
    setFieldErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await verifyEmail(email.trim(), token.trim());
      toast.success('Email verified. You can sign in now.');
      router.replace('/(auth)/login');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (!email.trim()) {
      setFieldErrors({ email: 'Email is required' });
      return;
    }
    setResending(true);
    try {
      await resendVerification(email.trim());
      toast.success('If an account exists, a new code was sent.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not resend code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthScreenShell>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled">
          <BrandMark />
          <Text style={styles.headline}>Verify Email</Text>
          <Text style={styles.subhead}>
            Enter the OTP sent to your email to activate your {BRAND.name} account.
          </Text>

          <FieldLabel required>Email</FieldLabel>
          <AuthInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined }));
            }}
            placeholder="you@domain.com"
            keyboardType="email-address"
          />
          <FieldError message={fieldErrors.email} />

          <FieldLabel required>Verification code</FieldLabel>
          <AuthInput
            value={token}
            onChangeText={(v) => {
              setToken(v);
              if (fieldErrors.token) setFieldErrors((e) => ({ ...e, token: undefined }));
            }}
            placeholder="6-digit OTP"
            keyboardType="number-pad"
            maxLength={8}
          />
          <FieldError message={fieldErrors.token} />

          <PrimaryButton label="Verify & Continue" onPress={onVerify} loading={loading} />

          <Text style={styles.resend} onPress={resending ? undefined : onResend}>
            {resending ? 'Sending code…' : 'Resend verification code'}
          </Text>

          <Text style={styles.footer} onPress={() => router.replace('/(auth)/login')}>
            Back to Sign In
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.four },
  headline: {
    fontSize: 28,
    fontWeight: '800',
    color: Lumina.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  subhead: {
    color: Lumina.textSecondary,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Spacing.four,
  },
  resend: {
    textAlign: 'center',
    marginTop: Spacing.three,
    color: Lumina.secondary,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    marginTop: Spacing.four,
    color: Lumina.primary,
    fontWeight: '700',
  },
});
