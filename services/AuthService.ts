import { SignInValues, SignUpData } from '../models/AuthForm';
import { CacheService } from './CacheService';
import { UserFacingError } from './errors';
import { AuthAccount, getAuthBackend } from './firebase/authPort';
import { getStore, arrayRemove, arrayUnion, setDoc, updateDoc, deleteDoc } from './firebase/Store';
import { C, deleteTripCascade, nowIso, Session, TripDoc } from './firebase/support';

export interface AuthUser {
  id: string;
  email: string | null;
}

export type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT';

const listeners = new Set<(event: AuthEvent, user: AuthUser | null) => void>();
const announce = (event: AuthEvent, user: AuthUser | null) => listeners.forEach((l) => l(event, user));

let watching = false;
/** Start listening to Firebase once; it reports the saved login at startup and every change after. */
function watchLogin(): void {
  if (watching) return;
  watching = true;
  getAuthBackend()
    .then((backend) =>
      backend.onChange((account) => {
        Session.set(account?.id ?? null);
        announce(account ? 'SIGNED_IN' : 'SIGNED_OUT', account);
      }),
    )
    .catch((e) => {
      watching = false;
      console.warn('Watching the login failed', e);
    });
}

const NAME_FAILED = "Couldn't save your name. Please try again.";

export const AuthService = {
  /** Who is signed in on this phone, or null. Firebase keeps the login between launches. */
  async getCurrentUser(): Promise<AuthUser | null> {
    const user: AuthAccount | null = await (await getAuthBackend()).current();
    Session.set(user?.id ?? null);
    return user;
  },

  /** Be told whenever someone signs in or out. Returns an unsubscribe function. */
  onAuthChange(listener: (event: AuthEvent, user: AuthUser | null) => void): () => void {
    listeners.add(listener);
    watchLogin();
    return () => {
      listeners.delete(listener);
    };
  },

  /** Create an account and sign straight in. */
  async signUp({ displayName, email, password }: SignUpData): Promise<void> {
    const backend = await getAuthBackend();
    const account = await backend.create(email.trim(), password);
    Session.set(account.id);
    const store = await getStore();
    const name = displayName?.trim().slice(0, 50) || null;
    await store.write([setDoc(C.profiles, account.id, { display_name: name, created_at: nowIso() })]);
  },

  async signIn({ email, password }: SignInValues): Promise<void> {
    const account = await (await getAuthBackend()).signIn(email.trim(), password);
    Session.set(account.id);
  },

  /** Sign out. Trips stay in the cloud for the next sign-in. */
  async signOut(): Promise<void> {
    await (await getAuthBackend()).signOut();
    Session.set(null);
    await CacheService.clearLastUser();
  },

  /** The name on this person's profile, or null if there isn't one. */
  async getDisplayName(userId: string): Promise<string | null> {
    const store = await getStore();
    const profile = await store.get<{ display_name: string | null }>(C.profiles, userId);
    return profile?.display_name ?? null;
  },

  /** Change the name other members see. */
  async updateDisplayName(userId: string, displayName: string): Promise<void> {
    if (userId !== Session.get()) throw new UserFacingError(NAME_FAILED);
    const store = await getStore();
    if (!(await store.get(C.profiles, userId))) throw new UserFacingError(NAME_FAILED);
    await store.write([updateDoc(C.profiles, userId, { display_name: displayName })]);
  },

  /** Permanently delete the signed-in account. Trips only they organize, with other members, must be handed over first. */
  async deleteAccount(): Promise<void> {
    const uid = Session.require();
    const backend = await getAuthBackend();
    const store = await getStore();
    await backend.assertRecentLogin(); // before anything is deleted

    const trips = await store.query<TripDoc>(C.trips, [{ field: 'member_ids', op: 'array-contains', value: uid }]);
    const stuck = trips.some(
      (t) => t.organizer_ids.includes(uid) && t.member_ids.length > 1 && t.organizer_ids.every((o) => o === uid),
    );
    if (stuck) {
      throw new UserFacingError(
        'You are the only organizer of a trip that has other members. Make someone else an organizer in Trip Settings first.',
      );
    }
    for (const trip of trips) {
      if (trip.member_ids.length === 1) {
        await deleteTripCascade(store, trip); // trips nobody else is on go with them
      } else {
        await store.write([
          updateDoc(C.trips, trip.id, {
            member_ids: arrayRemove(uid),
            organizer_ids: arrayRemove(uid),
            former_ids: arrayUnion(uid),
          }),
        ]);
      }
    }
    await store.write([deleteDoc(C.profiles, uid)]);
    await backend.deleteCurrent();
    Session.set(null);
    await CacheService.clearLastUser();
  },
};
