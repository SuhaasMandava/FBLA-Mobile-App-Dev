import { UserFacingError } from '../../errors';
import { AuthAccount, AuthBackend } from '../authPort';

/** An in-memory stand-in for Firebase Authentication, for tests. */
export function createMemoryAuth(): AuthBackend {
  const accounts = new Map<string, { id: string; email: string; password: string }>();
  let signedIn: AuthAccount | null = null;
  let counter = 0;
  const listeners = new Set<(a: AuthAccount | null) => void>();
  const set = (a: AuthAccount | null) => {
    signedIn = a;
    listeners.forEach((l) => l(a));
  };

  return {
    async current() {
      return signedIn;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async create(email, password) {
      const key = email.trim().toLowerCase();
      if (accounts.has(key)) {
        throw new UserFacingError('An account with this email already exists. Try signing in instead.');
      }
      const id = `user-${++counter}`;
      accounts.set(key, { id, email: key, password });
      const account = { id, email: key };
      set(account);
      return account;
    },
    async signIn(email, password) {
      const found = accounts.get(email.trim().toLowerCase());
      if (!found || found.password !== password) throw new UserFacingError('Incorrect email or password.');
      const account = { id: found.id, email: found.email };
      set(account);
      return account;
    },
    async signOut() {
      set(null);
    },
    async assertRecentLogin() {},
    async deleteCurrent() {
      if (signedIn) accounts.delete(signedIn.email!);
      set(null);
    },
  };
}
