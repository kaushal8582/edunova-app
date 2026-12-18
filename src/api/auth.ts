import { Platform } from 'react-native';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

import { apiRequest } from './client';
import type {
  AuthUser,
  EducationInput,
  LoginResponse,
  RefreshResponse,
  RegisterResponse,
} from './types';

function devicePayload() {
  return {
    platform: Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'ANDROID' : 'OTHER',
    deviceName: Device.deviceName ?? undefined,
    appVersion: Constants.expoConfig?.version ?? undefined,
    deviceId: Device.osInternalBuildId ?? Device.modelId ?? undefined,
  } as const;
}

export async function register(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  education: EducationInput;
}) {
  return apiRequest<RegisterResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: input,
    auth: false,
  });
}

export async function verifyEmail(input: { email: string; token: string }) {
  return apiRequest<{ emailVerified: boolean; status: string }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: input,
    auth: false,
  });
}

export async function resendVerification(email: string) {
  return apiRequest<Record<string, never>>('/api/v1/auth/resend-verification', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

export async function login(input: { email: string; password: string }) {
  return apiRequest<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: {
      email: input.email,
      password: input.password,
      device: devicePayload(),
    },
    auth: false,
  });
}

export async function refreshSession(refreshToken: string) {
  return apiRequest<RefreshResponse>('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
    auth: false,
  });
}

export async function logout(refreshToken?: string | null) {
  return apiRequest<Record<string, never>>('/api/v1/auth/logout', {
    method: 'POST',
    body: refreshToken ? { refreshToken } : {},
    auth: false,
  });
}

export async function forgotPassword(email: string) {
  return apiRequest<Record<string, never>>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

export async function fetchMe() {
  return apiRequest<AuthUser>('/api/v1/auth/me', { method: 'GET', auth: true });
}
