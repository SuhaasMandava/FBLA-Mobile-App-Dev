/**
 * The one door to Firebase Authentication. `AuthService` talks to this, so tests can swap it for
 * an in-memory version (`testing/memoryAuth.ts`).
 */
export interface AuthAccount {
  id: string;
  email: string | null;
}

export interface AuthBackend {
  /** Resolves with whoever is signed in once the saved login has been read, or null. */
  current(): Promise<AuthAccount | null>;
  /** Called on every sign-in and sign-out, including a login restored at startup. */
  onChange(listener: (account: AuthAccount | null) => void): () => void;
  create(email: string, password: string): Promise<AuthAccount>;
  signIn(email: string, password: string): Promise<AuthAccount>;
  signOut(): Promise<void>;
  /** Throws a message to show unless the person signed in a moment ago (Firebase insists before deleting a login). */
  assertRecentLogin(): Promise<void>;
  /** Delete the signed-in login. */
  deleteCurrent(): Promise<void>;
}

let current: AuthBackend | null = null;

/** Tests hand in their own backend; the app never calls this. */
export function setAuthBackend(backend: AuthBackend | null): void {
  current = backend;
}

/** The ready backend. Firebase Authentication is only loaded when first needed. */
export async function getAuthBackend(): Promise<AuthBackend> {
  if (!current) current = (await import('./authBackend')).authBackend;
  return current;
}
