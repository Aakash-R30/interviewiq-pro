export const webEnv = {
  apiUrl:
    (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
    'http://localhost:8000',
  firebaseApiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || '',
  firebaseAuthDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || '',
  firebaseProjectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || '',
  firebaseAppId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || '',
  razorpayKeyId: (import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined) || '',
  sentryDsn: (import.meta.env.VITE_SENTRY_DSN as string | undefined) || '',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    webEnv.firebaseApiKey &&
    webEnv.firebaseAuthDomain &&
    webEnv.firebaseProjectId &&
    webEnv.firebaseAppId,
  );
}
