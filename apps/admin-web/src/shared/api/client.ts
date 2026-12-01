import axios, { type AxiosResponse } from 'axios'
import { auth, isMockMode } from '@/shared/lib/firebase'

export type ApiResponseMeta = {
  requestId: string
  timestamp: string
  pagination?: { page: number; pageSize: number; totalItems: number; totalPages: number }
}

declare module 'axios' {
  interface AxiosResponse<T = any, D = any> {
    apiMeta?: ApiResponseMeta
  }
}

// All HTTP access goes through this client. When the NestJS API is ready,
// set VITE_API_BASE_URL and VITE_USE_MOCK=false — module code stays unchanged.
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1',
  timeout: 15000,
})

apiClient.interceptors.request.use(async (config) => {
  const token = await auth?.currentUser?.getIdToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    const body = response.data
    if (body && typeof body === 'object' && 'data' in body && 'meta' in body) {
      response.apiMeta = body.meta as ApiResponseMeta
      response.data = body.data
    }
    return response
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const body = error.response?.data as { error?: { message?: unknown } } | undefined
      if (typeof body?.error?.message === 'string') error.message = body.error.message
    }
    return Promise.reject(error)
  },
)

// Simulates network latency for mock implementations.
export function mockDelay<T>(data: T, ms = 400): Promise<T> {
  if (!isMockMode) throw new Error('mockDelay used outside mock mode')
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}
