import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isMockMode = import.meta.env.VITE_USE_MOCK === 'true'
export const isAdmissionsMockMode = isMockMode && import.meta.env.VITE_ADMISSIONS_USE_MOCK !== 'false'
export const isFirebaseEnabled = !isMockMode || !isAdmissionsMockMode

let app: FirebaseApp | null = null
let auth: Auth | null = null

// Firebase is initialized for the Admissions real-slice override even while other modules stay mocked.
if (isFirebaseEnabled) {
  app = initializeApp(firebaseConfig)
  auth = getAuth(app)
}

export { app, auth }
