import { create, isAxiosError } from 'axios';

export const mockMode = process.env.EXPO_PUBLIC_API_MODE !== 'real';
const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL;
let token: string | undefined;

export const api = create({ baseURL, timeout: Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS) || 15000 });
export function setApiToken(value?: string) {
  token = value;
}
api.interceptors.request.use((request) => {
  if (!baseURL) throw new Error('The school API address is missing.');
  if (token) request.headers.Authorization = 'Bearer ' + token;
  return request;
});
api.interceptors.response.use((response) => response, (error: unknown) => {
  if (!isAxiosError<{ message?: string }>(error)) return Promise.reject(error);
  const message = error.response?.data?.message;
  return Promise.reject(new Error(typeof message === 'string' ? message :
    error.response ? 'The school server could not complete the request.' : 'Could not reach the school server. Check your connection and try again.'));
});
