import { isFirebaseConfigured, webEnv } from './env.js';

export async function signInWithFirebaseGoogle(): Promise<{
  idToken: string;
  name?: string;
  email?: string;
  avatarUrl?: string;
}> {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase web credentials are not configured; use Demo Login or Email Login.');
  }

  const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider, signInWithPopup }] =
    await Promise.all([import('firebase/app'), import('firebase/auth')]);

  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: webEnv.firebaseApiKey,
      authDomain: webEnv.firebaseAuthDomain,
      projectId: webEnv.firebaseProjectId,
      appId: webEnv.firebaseAppId,
    });

  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  const idToken = await result.user.getIdToken();

  return {
    idToken,
    name: result.user.displayName ?? undefined,
    email: result.user.email ?? undefined,
    avatarUrl: result.user.photoURL ?? undefined,
  };
}
