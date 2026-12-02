import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { TripServiceError, UserFacingError } from '../errors';
import { Db } from './Database';

export const newId = (): string => randomUUID();
export const nowIso = (): string => new Date().toISOString();

export const hashPassword = (salt: string, password: string): Promise<string> =>
  digestStringAsync(CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);

/** Who is signed in on this phone. Set by AuthService; every service reads it instead of a login token. */
let signedInUserId: string | null = null;
export const Session = {
  set(userId: string | null): void {
    signedInUserId = userId;
  },
  get(): string | null {
    return signedInUserId;
  },
  /** The signed-in person, or a plain-language error if nobody is. */
  require(): string {
    if (!signedInUserId) throw new UserFacingError('Please sign in again.');
    return signedInUserId;
  },
};

export async function isMember(db: Db, tripId: string, userId: string | null): Promise<boolean> {
  if (!userId) return false;
  return (
    (await db.first('SELECT 1 AS ok FROM trip_members WHERE trip_id = ? AND user_id = ?', [tripId, userId])) !== null
  );
}

export async function isOrganizer(db: Db, tripId: string, userId: string | null): Promise<boolean> {
  if (!userId) return false;
  return (
    (await db.first("SELECT 1 AS ok FROM trip_members WHERE trip_id = ? AND user_id = ? AND role = 'organizer'", [
      tripId,
      userId,
    ])) !== null
  );
}

/** Throw `not_permitted` unless the signed-in person is on the trip. Returns their id. */
export async function requireMember(db: Db, tripId: string, message = "You're not part of this trip."): Promise<string> {
  const uid = Session.require();
  if (!(await isMember(db, tripId, uid))) throw new TripServiceError('not_permitted', message);
  return uid;
}

/** The signed-in person may change a row they wrote; organizers may change anyone's. */
export async function isAuthorOrOrganizer(
  db: Db,
  tripId: string,
  createdBy: string | null,
  uid: string,
): Promise<boolean> {
  if (!(await isMember(db, tripId, uid))) return false;
  return createdBy === uid || (await isOrganizer(db, tripId, uid));
}

/** Add days to an ISO date (`YYYY-MM-DD`). */
export function addDaysIso(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Order-independent comparison of two JSON texts (an object's keys have no order). */
export function sameJson(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)))
      : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

export function parseJson<T>(text: unknown): T | null {
  if (typeof text !== 'string') return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
