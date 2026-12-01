import { Injectable, OnModuleInit } from '@nestjs/common';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { Auth } from 'firebase-admin/auth';

@Injectable()
export class FirebaseAdminService implements OnModuleInit {
  private firebaseAuth!: Auth;

  onModuleInit(): void {
    const app =
      getApps()[0] ??
      initializeApp({
        credential: applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID ?? process.env.GOOGLE_CLOUD_PROJECT,
      });
    this.firebaseAuth = getAuth(app);
  }

  verifyIdToken(token: string) {
    return this.firebaseAuth.verifyIdToken(token, true);
  }
}
