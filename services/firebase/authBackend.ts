import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import { UserFacingError } from '../errors';
import { AuthAccount, AuthBackend } from './authPort';
import { firebaseAuth } from './firebase';

const account = (u: { uid: string; email: string | null }): AuthAccount => ({ id: u.uid, email: u.email });

/** Firebase error codes turned into messages that are safe to show. */
function friendly(e: unknown): never {
  const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/email-already-in-use':
      throw new UserFacingError('An account with this email already exists. Try signing in instead.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      throw new UserFacingError('Incorrect email or password.');
    case 'auth/weak-password':
      throw new UserFacingError('Choose a longer password (at least 6 characters).');
    case 'auth/too-many-requests':
      throw new UserFacingError('Too many tries. Wait a minute and try again.');
    case 'auth/requires-recent-login':
      throw new UserFacingError('For safety, sign out, sign back in, and then delete your account.');
    case 'auth/network-request-failed':
      throw new UserFacingError("You appear to be offline. Check your connection and try again.");
    default:
      throw e;
  }
}

export const authBackend: AuthBackend = {
  async current() {
    const auth = firebaseAuth();
    await auth.authStateReady();
    return auth.currentUser ? account(auth.currentUser) : null;
  },

  onChange(listener) {
    return onAuthStateChanged(firebaseAuth(), (user) => listener(user ? account(user) : null));
  },

  async create(email, password) {
    try {
      return account((await createUserWithEmailAndPassword(firebaseAuth(), email, password)).user);
    } catch (e) {
      return friendly(e);
    }
  },

  async signIn(email, password) {
    try {
      return account((await signInWithEmailAndPassword(firebaseAuth(), email, password)).user);
    } catch (e) {
      return friendly(e);
    }
  },

  async signOut() {
    await fbSignOut(firebaseAuth());
  },

  async assertRecentLogin() {
    // The ID token's auth_time is when the password was last typed. metadata.lastSignInTime is not:
    // it stayed at the sign-up time after signing in again (seen on web, Dec 6).
    const user = firebaseAuth().currentUser;
    if (!user) return;
    const last = Date.parse((await user.getIdTokenResult()).authTime);
    if (!Number.isNaN(last) && Date.now() - last > 4 * 60_000) {
      throw new UserFacingError('For safety, sign out, sign back in, and then delete your account.');
    }
  },

  async deleteCurrent() {
    const user = firebaseAuth().currentUser;
    if (!user) return;
    try {
      await deleteUser(user);
    } catch (e) {
      friendly(e);
    }
  },
};
