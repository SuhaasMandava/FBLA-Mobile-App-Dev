import { randomUUID } from 'expo-crypto';
import { SignInValues, SignUpData } from '../models/AuthForm';
import { CacheService } from './CacheService';
import { getDatabase } from './db/Database';
import { hashPassword, newId, nowIso, Session } from './db/support';
import { UserFacingError } from './errors';

export interface AuthUser {
  id: string;
  email: string | null;
}

export type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT';

const CURRENT_USER_KEY = 'current_user';

const listeners = new Set<(event: AuthEvent, user: AuthUser | null) => void>();
const announce = (event: AuthEvent, user: AuthUser | null) => listeners.forEach((l) => l(event, user));

async function userById(id: string): Promise<AuthUser | null> {
  const db = await getDatabase();
  const row = await db.first<{ id: string; email: string }>('SELECT id, email FROM accounts WHERE id = ?', [id]);
  return row ? { id: row.id, email: row.email } : null;
}

async function remember(userId: string | null): Promise<void> {
  const db = await getDatabase();
  Session.set(userId);
  await db.transaction(() =>
    db.run('INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      CURRENT_USER_KEY,
      userId,
    ]),
  );
}

export const AuthService = {
  /** Who is signed in on this phone, or null. The login is saved in the phone's database. */
  async getCurrentUser(): Promise<AuthUser | null> {
    const db = await getDatabase();
    const row = await db.first<{ value: string | null }>('SELECT value FROM app_state WHERE key = ?', [CURRENT_USER_KEY]);
    const user = row?.value ? await userById(row.value) : null;
    Session.set(user?.id ?? null);
    return user;
  },

  /** Be told whenever someone signs in or out. Returns an unsubscribe function. */
  onAuthChange(listener: (event: AuthEvent, user: AuthUser | null) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Create an account on this phone and sign straight in. Accounts never leave the phone. */
  async signUp({ displayName, email, password }: SignUpData): Promise<void> {
    const db = await getDatabase();
    const address = email.trim();
    const id = newId();
    const salt = randomUUID();
    const hash = await hashPassword(salt, password);
    await db.transaction(async () => {
      if (await db.first('SELECT 1 AS ok FROM accounts WHERE email = ?', [address])) {
        throw new UserFacingError('An account with this email already exists. Try signing in instead.');
      }
      const now = nowIso();
      await db.run('INSERT INTO accounts (id, email, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)', [
        id,
        address,
        hash,
        salt,
        now,
      ]);
      const name = displayName?.trim().slice(0, 50) || null;
      await db.run('INSERT INTO profiles (id, display_name, created_at) VALUES (?, ?, ?)', [id, name, now]);
    });
    await remember(id);
    announce('SIGNED_IN', { id, email: address });
  },

  async signIn({ email, password }: SignInValues): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ id: string; email: string; password_hash: string; salt: string }>(
      'SELECT id, email, password_hash, salt FROM accounts WHERE email = ?',
      [email.trim()],
    );
    // Same message for an unknown email and a wrong password.
    if (!row || (await hashPassword(row.salt, password)) !== row.password_hash) {
      throw new UserFacingError('Incorrect email or password.');
    }
    await remember(row.id);
    announce('SIGNED_IN', { id: row.id, email: row.email });
  },

  /** Sign out. Trips and everything else stay saved on the phone for the next sign-in. */
  async signOut(): Promise<void> {
    await remember(null);
    await CacheService.clearLastUser();
    announce('SIGNED_OUT', null);
  },

  /** The name on this person's profile, or null if there isn't one. */
  async getDisplayName(userId: string): Promise<string | null> {
    const db = await getDatabase();
    const row = await db.first<{ display_name: string | null }>('SELECT display_name FROM profiles WHERE id = ?', [userId]);
    return row?.display_name ?? null;
  },

  /** Change the name other members see. */
  async updateDisplayName(userId: string, displayName: string): Promise<void> {
    const db = await getDatabase();
    if (userId !== Session.get()) throw new UserFacingError("Couldn't save your name. Please try again.");
    const { changes } = await db.transaction(() =>
      db.run('UPDATE profiles SET display_name = ? WHERE id = ?', [displayName, userId]),
    );
    if (changes === 0) throw new UserFacingError("Couldn't save your name. Please try again.");
  },

  /** Permanently delete the signed-in account. Trips only they organize, with other members, must be handed over first. */
  async deleteAccount(): Promise<void> {
    const db = await getDatabase();
    const uid = Session.require();
    await db.transaction(async () => {
      const stuck = await db.first(
        `SELECT 1 AS ok FROM trip_members me
          WHERE me.user_id = ? AND me.role = 'organizer'
            AND EXISTS (SELECT 1 FROM trip_members o WHERE o.trip_id = me.trip_id AND o.user_id <> ?)
            AND NOT EXISTS (SELECT 1 FROM trip_members o WHERE o.trip_id = me.trip_id AND o.user_id <> ? AND o.role = 'organizer')`,
        [uid, uid, uid],
      );
      if (stuck) {
        throw new UserFacingError(
          'You are the only organizer of a trip that has other members. Make someone else an organizer in Trip Settings first.',
        );
      }
      // Trips nobody else is on go with them.
      await db.run(
        `DELETE FROM trips WHERE id IN (SELECT trip_id FROM trip_members WHERE user_id = ?)
            AND NOT EXISTS (SELECT 1 FROM trip_members m WHERE m.trip_id = trips.id AND m.user_id <> ?)`,
        [uid, uid],
      );
      await db.run('DELETE FROM accounts WHERE id = ?', [uid]);
    });
    await remember(null);
    await CacheService.clearLastUser();
    announce('SIGNED_OUT', null);
  },
};
