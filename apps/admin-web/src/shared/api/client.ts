import axios from 'axios'
import { auth, isMockMode } from '@/shared/lib/firebase'

// All HTTP access goes through this client. When the NestJS API is ready,
// set VITE_API_BASE_URL and VITE_USE_MOCK=false — module code stays unchanged.
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000',
  timeout: 15000,
})

apiClient.interceptors.request.use(async (config) => {
  const token = await auth?.currentUser?.getIdToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Simulates network latency for mock implementations.
export function mockDelay<T>(data: T, ms = 400): Promise<T> {
  if (!isMockMode) throw new Error('mockDelay used outside mock mode')
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}
