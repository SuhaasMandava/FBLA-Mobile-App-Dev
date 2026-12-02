import { DatabaseSync } from 'node:sqlite';
import { createQueue, Db, SqlValue } from '../Database';
import { migrate } from '../schema';

/** A real, in-memory SQLite database with the app's schema, for tests (Node's built-in SQLite). */
export async function createTestDb(): Promise<Db> {
  const native = new DatabaseSync(':memory:');
  native.exec('PRAGMA foreign_keys = ON;');
  const enqueue = createQueue();
  const db: Db = {
    exec: async (sql) => {
      native.exec(sql);
    },
    run: async (sql, params: SqlValue[] = []) => {
      const result = native.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    all: async <T>(sql: string, params: SqlValue[] = []) =>
      native.prepare(sql).all(...params).map((row) => ({ ...row })) as T[],
    first: async <T>(sql: string, params: SqlValue[] = []) => {
      const row = native.prepare(sql).get(...params);
      return (row ? { ...row } : null) as T | null;
    },
    transaction: (work) =>
      enqueue(async () => {
        native.exec('BEGIN');
        try {
          const result = await work();
          native.exec('COMMIT');
          return result;
        } catch (e) {
          native.exec('ROLLBACK');
          throw e;
        }
      }),
  };
  await migrate(db);
  return db;
}
