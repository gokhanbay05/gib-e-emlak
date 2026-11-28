import type { TTBSVerifyResult, UserSession } from '../types';
import { apiRequest, setStoredAuthToken } from './client';

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  phone: string;
  role: 'AGENT' | 'CUSTOMER';
  kvkk_accepted: boolean;
  ttbs_document_no?: string | null;
  ttbs_service_unavailable?: boolean;
  office_phone?: string | null;
  agency_name?: string | null;
  logo_url?: string | null;
  avatar_url?: string | null;
  city?: string | null;
  district?: string | null;
  neighborhood?: string | null;
  address_detail?: string | null;
}

export interface RegisterResponse {
  message: string;
  verification_required: boolean;
  email: string;
  mail_sent: boolean;
  dev_code?: string | null;
}

export interface AuthSuccessResponse {
  message: string;
  access_token?: string;
  user: UserSession;
}

export function verifyTtbsDocument(
  ttbsDocumentNo: string,
  agencyName?: string,
): Promise<TTBSVerifyResult> {
  return apiRequest<TTBSVerifyResult>('/api/verify/ttbs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ttbs_document_no: ttbsDocumentNo,
      agency_name: agencyName || undefined,
      check_duplicate: true,
    }),
  });
}

export async function uploadRegisterAvatar(
  file: File,
): Promise<{ url: string; filename: string; message: string }> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<{ url: string; filename: string; message: string }>(
    '/api/uploads/register-avatar',
    {
      method: 'POST',
      body: formData,
    },
  );
}

export function registerAccount(
  payload: RegisterPayload,
): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function verifyEmailCode(
  email: string,
  code: string,
): Promise<AuthSuccessResponse> {
  const res = await apiRequest<AuthSuccessResponse>('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  if (res.access_token) {
    setStoredAuthToken(res.access_token);
  }
  return res;
}

export function resendVerificationCode(email: string): Promise<{
  message: string;
  mail_sent?: boolean;
  dev_code?: string | null;
  already_verified?: boolean;
}> {
  return apiRequest('/api/auth/resend-verification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export async function loginAccount(
  email: string,
  password: string,
): Promise<AuthSuccessResponse> {
  const res = await apiRequest<AuthSuccessResponse>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (res.access_token) {
    setStoredAuthToken(res.access_token);
  }
  return res;
}

export function forgotPassword(email: string): Promise<{
  message: string;
  email: string;
  mail_sent: boolean;
  dev_code?: string | null;
}> {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(
  email: string,
  code: string,
  newPassword: string,
): Promise<{ message: string }> {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code, new_password: newPassword }),
  });
}

export function fetchRegisteredUsers(): Promise<{ users: UserSession[] }> {
  return apiRequest<{ users: UserSession[] }>('/api/auth/users');
}

export async function updateProfile(
  userId: number,
  payload: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    current_password: string;
    new_password?: string;
    avatar_url?: string;
  },
): Promise<AuthSuccessResponse> {
  const res = await apiRequest<AuthSuccessResponse>(
    `/api/auth/profile/${userId}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (res.access_token) {
    setStoredAuthToken(res.access_token);
  }
  return res;
}
