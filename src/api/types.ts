export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
};

export type EducationLevel = 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE_EXAM' | 'OTHER';

export type EducationInput = {
  level: EducationLevel;
  classOrYear: string;
  institution: string;
  board: string;
  course: string;
};

export type AuthUser = {
  id: string;
  email: string;
  phone?: string | null;
  role: string;
  status: string;
  authProvider?: string;
  emailVerified: boolean;
  phoneVerified?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  permissions?: string[];
  profile?: {
    id?: string;
    userId?: string;
    fullName?: string;
    displayName?: string | null;
    avatar?: string | null;
  } | null;
};

export type LoginResponse = {
  accessToken: string;
  refreshToken?: string;
  user: AuthUser;
};

export type RegisterResponse = {
  user: AuthUser;
  profile: { fullName: string };
};

export type RefreshResponse = {
  accessToken: string;
  refreshToken?: string;
};
