import { Link, router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import {
  AuthInput,
  AuthScreenShell,
  AuthSegment,
  BrandMark,
  FieldError,
  FieldLabel,
  PrimaryButton,
  SocialButton,
  TrustCard,
} from '@/components/auth/AuthUI';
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
  const [remember, setRemember] = useState(true);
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
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled">
          

          <View style={styles.topBar}></View>

          <BrandMark />

          <Text style={styles.headline}>Welcome Back</Text>
          <Text style={styles.subhead}>
            Continue your AI-guided preparation for NEET & JEE with real-time analytics and peer
            sprints.
          </Text>

          <AuthSegment
            mode="signin"
            onChange={(mode) => {
              if (mode === 'signup') router.push('/(auth)/register');
            }}
          />

          {/* <SocialButton
            label="G   Continue with Google"
            onPress={() => toast.info('Google sign-in will be available soon.')}
          /> */}

          {/* <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or continue with email</Text>
            <View style={styles.divider} />
          </View> */}

          <FieldLabel required>Email</FieldLabel>
          <AuthInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined }));
            }}
            placeholder="alex.sharma@domain.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            left={<Text style={styles.icon}>✉</Text>}
          />
          <FieldError message={fieldErrors.email} />

          <FieldLabel required>Password</FieldLabel>
          <AuthInput
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined }));
            }}
            placeholder="Enter your secret password"
            secureTextEntry={!showPassword}
            autoComplete="password"
            textContentType="password"
            left={<Text style={styles.icon}>🔒</Text>}
            right={
              <Pressable onPress={() => setShowPassword((v) => !v)}>
                <Text style={styles.eye}>{showPassword ? 'Hide' : 'Show'}</Text>
              </Pressable>
            }
          />
          <FieldError message={fieldErrors.password} />

          <View style={styles.helpers}>
            <Pressable style={styles.remember} onPress={() => setRemember((v) => !v)}>
              <View style={[styles.checkbox, remember && styles.checkboxOn]}>
                {remember ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.rememberText}>Remember device for 30d</Text>
            </Pressable>
            <Link href="/(auth)/forgot-password" style={styles.forgot}>
              Forgot Password?
            </Link>
          </View>

          <PrimaryButton label={`Sign In `} onPress={onSubmit} loading={loading} />

          <View style={styles.syncHint}>
            <Text style={styles.syncText}>⚡ Instant AI Copilot & Offline Sync Access</Text>
          </View>

          {/* <TrustCard /> */}

          <Text style={styles.footer}>
            Don&apos;t have an account?{' '}
            <Text style={styles.footerLink} onPress={() => router.push('/(auth)/register')}>
              Sign Up for Free
            </Text>
          </Text>
          <Text style={styles.legal}>
            By proceeding, you agree to {BRAND.name}&apos;s Terms of Service & Privacy Policy
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.four,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.four,
    gap: 12,
  },
  topTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: Lumina.text,
  },
  topAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Lumina.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    paddingHorizontal: 8,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    marginBottom: Spacing.three,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Lumina.surfaceDim,
  },
  dividerText: {
    color: Lumina.textMuted,
    fontSize: 12,
  },
  icon: {
    fontSize: 14,
  },
  eye: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  helpers: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  remember: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Lumina.outlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: Lumina.primary,
    borderColor: Lumina.primary,
  },
  checkMark: {
    color: Lumina.onPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  rememberText: {
    color: Lumina.textSecondary,
    fontSize: 12,
  },
  forgot: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  syncHint: {
    alignItems: 'center',
    marginTop: 12,
  },
  syncText: {
    color: Lumina.tertiary,
    fontWeight: '700',
    fontSize: 12,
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
  legal: {
    textAlign: 'center',
    marginTop: 10,
    color: Lumina.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
});
