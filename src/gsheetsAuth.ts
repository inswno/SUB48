import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const GSHEETS_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
];

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of GSHEETS_SCOPES) {
  provider.addScope(scope);
}

// Access token cached strictly in memory (NEVER stored in localStorage / sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;
let isCheckingAuth = true;
let currentUser: User | null = null;

export interface Sub48AuthState {
  isCheckingAuth: boolean;
  needsAuth: boolean;
  user: {
    email: string;
    displayName: string;
    photoURL: string;
  } | null;
}

function buildPublicState(): Sub48AuthState {
  const hasSession = Boolean(currentUser && cachedAccessToken);
  return {
    isCheckingAuth,
    needsAuth: !hasSession,
    user: hasSession && currentUser
      ? {
          email: currentUser.email || '',
          displayName: currentUser.displayName || '',
          photoURL: currentUser.photoURL || '',
        }
      : null,
  };
}

function notifyAuthListeners(): void {
  const state = buildPublicState();
  const win = window as unknown as {
    onSub48AuthStateChange?: (s: Sub48AuthState) => void;
  };
  if (typeof win.onSub48AuthStateChange === 'function') {
    win.onSub48AuthStateChange(state);
  }
  window.dispatchEvent(new CustomEvent('sub48-auth-change', { detail: state }));
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) {
    if (!cachedAccessToken && !isSigningIn) {
      cachedAccessToken = null;
    }
  } else {
    cachedAccessToken = null;
  }
  isCheckingAuth = false;
  notifyAuthListeners();
});

export async function signInWithGoogleSheets(): Promise<Sub48AuthState> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken || null;
    if (!token) {
      throw new Error('Token akses Google tidak diterima. Silakan coba lagi.');
    }
    currentUser = result.user;
    cachedAccessToken = token;
    isCheckingAuth = false;
    notifyAuthListeners();
    return buildPublicState();
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedAccessToken = null;
  currentUser = null;
  await firebaseSignOut(auth);
  isCheckingAuth = false;
  notifyAuthListeners();
}

export function clearInMemoryToken(): void {
  cachedAccessToken = null;
  notifyAuthListeners();
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function getAuthState(): Sub48AuthState {
  return buildPublicState();
}

const gauthBridge = {
  isReady: true,
  scopes: GSHEETS_SCOPES,
  signIn: signInWithGoogleSheets,
  signOut: signOutGoogleSheets,
  getAccessToken,
  clearToken: clearInMemoryToken,
  getState: getAuthState,
};

const optionalDirectGasUrl = String((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GSHEETS_WEBAPP_URL || '').trim();
if (optionalDirectGasUrl) {
  (window as unknown as { SUB48_DIRECT_GAS_URL?: string }).SUB48_DIRECT_GAS_URL = optionalDirectGasUrl;
}

(window as unknown as { sub48GAuth: typeof gauthBridge }).sub48GAuth = gauthBridge;
notifyAuthListeners();
