import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { env } from '../../config/env.js';

let firebaseApp: App | null = null;

export function isFirebaseConfigured(): boolean {
  return (
    env.AUTH_MODE === 'firebase' &&
    Boolean(
      env.FIREBASE_API_KEY &&
        env.FIREBASE_PROJECT_ID &&
        env.FIREBASE_CLIENT_EMAIL &&
        env.FIREBASE_PRIVATE_KEY
    )
  );
}

export function getFirebaseAdminAuth(): Auth {
  if (!firebaseApp) {
    const existing = getApps()[0];
    firebaseApp =
      existing ??
      initializeApp({
        credential: cert({
          projectId: env.FIREBASE_PROJECT_ID!,
          clientEmail: env.FIREBASE_CLIENT_EMAIL!,
          privateKey: env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
        }),
      });
  }
  return getAuth(firebaseApp);
}

interface IdentityToolkitResponse {
  idToken: string;
  email: string;
  localId: string;
  displayName?: string;
}

export async function firebaseSignUp(
  email: string,
  password: string,
  name: string
): Promise<IdentityToolkitResponse> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${env.FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        displayName: name,
        returnSecureToken: true,
      }),
    }
  );
  const data = (await res.json()) as IdentityToolkitResponse & {
    error?: { message?: string };
  };
  if (!res.ok) {
    const msg = data.error?.message ?? 'FIREBASE_SIGNUP_FAILED';
    throw new Error(msg);
  }
  return data;
}

export async function firebaseLookupIdToken(idToken: string): Promise<{
  localId: string;
  email: string;
  displayName?: string;
}> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  const data = (await res.json()) as {
    users?: Array<{ localId: string; email: string; displayName?: string }>;
    error?: { message?: string };
  };
  if (!res.ok || !data.users?.[0]) {
    throw new Error(data.error?.message ?? 'INVALID_FIREBASE_ID_TOKEN');
  }
  return data.users[0];
}

export async function firebaseSignIn(
  email: string,
  password: string
): Promise<IdentityToolkitResponse> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${env.FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: true,
      }),
    }
  );
  const data = (await res.json()) as IdentityToolkitResponse & {
    error?: { message?: string };
  };
  if (!res.ok) {
    const msg = data.error?.message ?? 'FIREBASE_LOGIN_FAILED';
    throw new Error(msg);
  }
  return data;
}
