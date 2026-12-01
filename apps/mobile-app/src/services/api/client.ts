import { create, isAxiosError } from 'axios';
import { firebaseAuth } from '@/services/auth/firebase';

type ApiResponseMeta = {
  requestId: string;
  timestamp: string;
  pagination?: { page: number; pageSize: number; totalItems: number; totalPages: number };
};

declare module 'axios' {
  interface AxiosResponse<T = any, D = any> {
    apiMeta?: ApiResponseMeta;
  }
}

export const mockMode = process.env.EXPO_PUBLIC_API_MODE !== 'real';
const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL;
let token: string | undefined;

export const api = create({ baseURL, timeout: Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS) || 15000 });
export function setApiToken(value?: string) {
  token = value;
}
api.interceptors.request.use((request) => {
  if (!baseURL) throw new Error('The school API address is missing.');
  const currentUser = firebaseAuth?.currentUser;
  if (currentUser) {
    return currentUser.getIdToken().then((idToken) => {
      request.headers.Authorization = 'Bearer ' + idToken;
      return request;
    });
  }
  if (token) request.headers.Authorization = 'Bearer ' + token;
  return request;
});
api.interceptors.response.use((response) => {
  const body = response.data;
  if (body && typeof body === 'object' && 'data' in body && 'meta' in body) {
    response.apiMeta = body.meta as ApiResponseMeta;
    response.data = body.data;
  }
  return response;
}, (error: unknown) => {
  if (!isAxiosError<{ error?: { message?: unknown } }>(error)) return Promise.reject(error);
  const message = error.response?.data?.error?.message;
  return Promise.reject(new Error(typeof message === 'string' ? message :
    error.response ? 'The school server could not complete the request.' : 'Could not reach the school server. Check your connection and try again.'));
});
