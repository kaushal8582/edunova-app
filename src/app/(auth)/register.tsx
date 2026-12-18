import { router } from 'expo-router';
import { useMemo, useState } from 'react';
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
import type { EducationLevel } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import {
  AuthInput,
  AuthScreenShell,
  AuthSegment,
  BrandMark,
  FieldError,
  FieldLabel,
  PrimaryButton,
} from '@/components/auth/AuthUI';
import { useToast } from '@/components/ui/Toast';
import { BRAND } from '@/constants/brand';
import { Lumina, Radius, Spacing } from '@/constants/theme';

const LEVELS: { value: EducationLevel; label: string }[] = [
  { value: 'COMPETITIVE_EXAM', label: 'NEET / JEE' },
  { value: 'SCHOOL', label: 'School' },
  { value: 'COLLEGE', label: 'College' },
  { value: 'OTHER', label: 'Other' },
];

function passwordHint(password: string) {
  const checks = [
    { ok: password.length >= 8 && password.length <= 15, label: '8–15 chars' },
    { ok: /[A-Z]/.test(password), label: 'Upper' },
    { ok: /[a-z]/.test(password), label: 'Lower' },
    { ok: /[0-9]/.test(password), label: 'Number' },
    { ok: /[^A-Za-z0-9]/.test(password), label: 'Special' },
  ];
  return checks;
}

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [level, setLevel] = useState<EducationLevel>('COMPETITIVE_EXAM');
  const [classOrYear, setClassOrYear] = useState('Dropper / 12th');
  const [institution, setInstitution] = useState('');
  const [board, setBoard] = useState('CBSE');
  const [course, setCourse] = useState('NEET');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
  }>({});

  const checks = useMemo(() => passwordHint(password), [password]);
  const passwordOk = checks.every((c) => c.ok);

  const onSubmit = async () => {
    const next: typeof fieldErrors = {};
    if (fullName.trim().length < 2) next.fullName = 'Full name is required';
    if (!email.trim()) next.email = 'Email is required';
    if (!passwordOk) next.password = 'Password must meet all requirements';
    setFieldErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        education: {
          level,
          classOrYear: classOrYear.trim() || 'N/A',
          institution: institution.trim() || 'N/A',
          board: board.trim() || 'N/A',
          course: course.trim() || 'N/A',
        },
      });
      toast.success('Account created. Verify your email to continue.');
      router.replace({ pathname: '/(auth)/verify-email', params: { email: email.trim() } });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Unable to create account.');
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
          <BrandMark />
          <Text style={styles.headline}>Create Account</Text>
          <Text style={styles.subhead}>
            Join {BRAND.name} for AI-guided NEET & JEE prep, adaptive mocks, and offline sync.
          </Text>

          <AuthSegment
            mode="signup"
            onChange={(mode) => {
              if (mode === 'signin') router.replace('/(auth)/login');
            }}
          />

          <FieldLabel required>Full name</FieldLabel>
          <AuthInput
            value={fullName}
            onChangeText={(v) => {
              setFullName(v);
              if (fieldErrors.fullName) setFieldErrors((e) => ({ ...e, fullName: undefined }));
            }}
            placeholder="Alex Sharma"
            autoCapitalize="words"
          />
          <FieldError message={fieldErrors.fullName} />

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
          />
          <FieldError message={fieldErrors.email} />

          <FieldLabel>Phone (optional)</FieldLabel>
          <AuthInput
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
          />

          <FieldLabel required>Password</FieldLabel>
          <AuthInput
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined }));
            }}
            placeholder="Pass@1234"
            secureTextEntry={!showPassword}
            right={
              <Pressable onPress={() => setShowPassword((v) => !v)}>
                <Text style={styles.eye}>{showPassword ? 'Hide' : 'Show'}</Text>
              </Pressable>
            }
          />
          <FieldError message={fieldErrors.password} />
          <View style={styles.checks}>
            {checks.map((c) => (
              <Text key={c.label} style={[styles.check, c.ok && styles.checkOk]}>
                {c.ok ? '✓' : '○'} {c.label}
              </Text>
            ))}
          </View>

          <FieldLabel required>Preparation track</FieldLabel>
          <View style={styles.levels}>
            {LEVELS.map((item) => (
              <Pressable
                key={item.value}
                onPress={() => setLevel(item.value)}
                style={[styles.levelChip, level === item.value && styles.levelChipOn]}>
                <Text style={[styles.levelText, level === item.value && styles.levelTextOn]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <FieldLabel>Class / Year</FieldLabel>
          <AuthInput value={classOrYear} onChangeText={setClassOrYear} placeholder="12th / Dropper" />

          <FieldLabel>Institution</FieldLabel>
          <AuthInput value={institution} onChangeText={setInstitution} placeholder="Coaching / School name" />

          <FieldLabel>Board</FieldLabel>
          <AuthInput value={board} onChangeText={setBoard} placeholder="CBSE / State" />

          <FieldLabel>Course</FieldLabel>
          <AuthInput value={course} onChangeText={setCourse} placeholder="NEET / JEE" />

          <PrimaryButton label={`Create ${BRAND.name} Account`} onPress={onSubmit} loading={loading} />

          <Text style={styles.footer}>
            Already have an account?{' '}
            <Text style={styles.footerLink} onPress={() => router.replace('/(auth)/login')}>
              Sign In
            </Text>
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
  eye: {
    color: Lumina.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  checks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.three,
    marginTop: -4,
  },
  check: {
    fontSize: 11,
    color: Lumina.textMuted,
    fontWeight: '600',
  },
  checkOk: {
    color: Lumina.success,
  },
  levels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.three,
  },
  levelChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Lumina.surface,
  },
  levelChipOn: {
    backgroundColor: Lumina.primaryContainerAlt,
  },
  levelText: {
    color: Lumina.textSecondary,
    fontWeight: '600',
    fontSize: 12,
  },
  levelTextOn: {
    color: Lumina.primary,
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
