import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const WORKSPACE_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

export const googleAuthProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  googleAuthProvider.addScope(scope);
}

// Strict in-memory token cache (never stored in localStorage or sessionStorage)
let cachedGoogleAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedGoogleAccessToken = null;
  }
});

const AUTH_ERROR_HINTS: Record<string, string> = {
  'auth/popup-blocked':
    'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.',
  'auth/popup-closed-by-user':
    'The Google sign-in window was closed before finishing. Please try again.',
  'auth/cancelled-popup-request':
    'A sign-in request is already in progress. Please wait a moment and try again.',
  'auth/network-request-failed':
    'Network error while contacting Google. Check your connection and try again.',
  'auth/operation-not-allowed':
    'Google sign-in is not enabled for this Firebase project. Enable it in Firebase Console → Authentication → Sign-in method.',
  'auth/internal-error': 'Firebase returned an internal error. Please try again.',
};

export function getAuthErrorMessage(
  error: unknown,
  fallback = 'Sign-in cancelled or failed.',
): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const message = error instanceof Error ? error.message : '';
  const isUnauthorizedDomain =
    code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain');

  if (isUnauthorizedDomain) {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'this domain';
    return `Sign-in is blocked because "${host}" is not an authorized Firebase domain. Add it in Firebase Console → Authentication → Settings → Authorized domains, then reload this page.`;
  }

  if (code && AUTH_ERROR_HINTS[code]) return AUTH_ERROR_HINTS[code];

  for (const [key, hint] of Object.entries(AUTH_ERROR_HINTS)) {
    if (message.includes(key)) return hint;
  }
  return message || fallback;
}

export const signInWithGoogle = async () => {
  const result = await signInWithPopup(auth, googleAuthProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedGoogleAccessToken = credential.accessToken;
  }
  return result;
};

export const connectGoogleSheets = async (): Promise<string> => {
  const sheetsProvider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    sheetsProvider.addScope(scope);
  }
  sheetsProvider.setCustomParameters({ prompt: 'consent' });
  const result = await signInWithPopup(auth, sheetsProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Could not obtain Google Sheets authorization token. Please approve access in the popup.');
  }
  cachedGoogleAccessToken = credential.accessToken;
  return credential.accessToken;
};

export const getGoogleAccessToken = (): string | null => cachedGoogleAccessToken;

export const clearGoogleAccessToken = () => {
  cachedGoogleAccessToken = null;
};

export const logOut = async () => {
  cachedGoogleAccessToken = null;
  await signOut(auth);
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in first.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (cachedGoogleAccessToken && !headers.has('X-Google-Access-Token')) {
    headers.set('X-Google-Access-Token', cachedGoogleAccessToken);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
