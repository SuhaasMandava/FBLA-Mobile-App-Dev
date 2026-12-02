/**
 * The one door to the phone's SQLite file. Services talk to this small interface, never to
 * `expo-sqlite` directly, so the same code runs in the app (expo-sqlite) and in tests (Node's
 * built-in SQLite, see `services/db/__tests__/testDb.ts`).
 */
export type SqlValue = string | number | null;
export type SqlRow = Record<string, unknown>;

export interface Db {
  /** Run one or more statements with no parameters (schema, pragmas). */
  exec(sql: string): Promise<void>;
  /** Run one write. `changes` is how many rows it touched. */
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T = SqlRow>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T = SqlRow>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** All-or-nothing: if `work` throws, every write inside it is undone. Calls queue up one at a time. */
  transaction<T>(work: () => Promise<T>): Promise<T>;
}

/** Runs tasks strictly one after another, so two transactions never overlap on one connection. */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task, task);
    tail = result.catch(() => undefined);
    return result;
  };
}

let current: Db | null = null;
let opening: Promise<Db> | null = null;

/** Tests hand in their own database; the app never calls this. */
export function setDatabase(db: Db | null): void {
  current = db;
  opening = null;
}

/** The ready database: opened and brought up to the current schema on first use. */
export function getDatabase(): Promise<Db> {
  if (current) return Promise.resolve(current);
  opening ??= (async () => {
    const { openExpoDatabase } = await import('./openExpoDatabase');
    const db = await openExpoDatabase();
    current = db;
    return db;
  })().catch((e) => {
    opening = null; // let the next call try again
    throw e;
  });
  return opening;
}
