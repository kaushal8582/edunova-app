import { router } from 'expo-router';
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

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const { forgotPassword } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string }>({});

  const onSubmit = async () => {
    if (!email.trim()) {
      setFieldErrors({ email: 'Email is required' });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      toast.success(
        `If an account exists for ${email.trim()}, check your inbox for the reset link.`
      );
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Request failed.');
    } finally {
      setLoading(false);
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
          <Text style={styles.headline}>Reset Password</Text>
          <Text style={styles.subhead}>
            We&apos;ll email reset instructions if a {BRAND.name} account exists for that address.
          </Text>

          <FieldLabel required>Email</FieldLabel>
          <AuthInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (fieldErrors.email) setFieldErrors({});
            }}
            placeholder="you@domain.com"
            keyboardType="email-address"
            autoComplete="email"
          />
          <FieldError message={fieldErrors.email} />

          <PrimaryButton label="Send reset link" onPress={onSubmit} loading={loading} />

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
  footer: {
    textAlign: 'center',
    marginTop: Spacing.four,
    color: Lumina.primary,
    fontWeight: '700',
  },
});
