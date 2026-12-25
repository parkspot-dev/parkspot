import { initializeApp } from 'firebase/app';
import { getDatabase, ref, get, child } from 'firebase/database';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Firebase SDKs reach for `window` / `document` / `IndexedDB` during init.
// Under SSR (`vite-ssg build` / `@vue/server-renderer`) none of those exist,
// so we lazy-initialize on first use and short-circuit on the server.
const isBrowser = typeof window !== 'undefined';
const hasFirebaseConfig = Boolean(firebaseConfig.apiKey);
const useFirebase = isBrowser && hasFirebaseConfig;

let firebaseApp = null;

function getFirebaseApp() {
    if (!useFirebase) {
        return null;
    }
    if (!firebaseApp) {
        firebaseApp = initializeApp(firebaseConfig);
    }
    return firebaseApp;
}

/**
 * Browser-only Firebase Auth handle. On the server we expose a tiny stub that
 * satisfies the `onAuthStateChanged(auth, ...)` contract so consumers can be
 * imported safely during SSR without doing their own typeof-window checks.
 */
// On the server, `auth` is imported by call sites that don't always check
// for SSR (e.g. axios interceptors that call `auth.authStateReady()` before
// every request). The stub satisfies the surface that we know is touched at
// SSR-eval time without dragging in the Firebase Web SDK.
const serverAuthStub = {
    currentUser: null,
    authStateReady: () => Promise.resolve(),
    onAuthStateChanged: () => () => undefined,
    onIdTokenChanged: () => () => undefined,
    signOut: () => Promise.resolve(),
};

export const auth = useFirebase ? getAuth(getFirebaseApp()) : serverAuthStub;

/**
 * Reads a value at `path` in Firebase RTDB. Returns `null` on the server (we
 * don't need RTDB during SSR rendering — build-time data flows through
 * `src/utils/seo/rtdb-build.js`, which uses the REST API instead of the SDK).
 *
 * @param {string} path Slash-separated RTDB path, root-relative.
 * @returns {Promise<*>}
 */
export async function getValueFromFirebase(path) {
    if (!useFirebase) {
        return null;
    }
    const app = getFirebaseApp();
    const res = await get(child(ref(getDatabase(app)), path));
    return await res.val();
}
