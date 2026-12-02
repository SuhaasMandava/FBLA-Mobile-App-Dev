import { openDatabaseAsync, SQLiteDatabase } from 'expo-sqlite';
import { createQueue, Db, SqlValue } from './Database';
import { migrate } from './schema';

const DATABASE_NAME = 'triphub.db';

function wrap(native: SQLiteDatabase): Db {
  const enqueue = createQueue();
  return {
    exec: (sql) => native.execAsync(sql),
    async run(sql, params: SqlValue[] = []) {
      const result = await native.runAsync(sql, params);
      return { changes: result.changes };
    },
    all: <T>(sql: string, params: SqlValue[] = []) => native.getAllAsync<T & object>(sql, params) as Promise<T[]>,
    async first<T>(sql: string, params: SqlValue[] = []) {
      return (await native.getFirstAsync<T & object>(sql, params)) as T | null;
    },
    transaction: (work) => enqueue(async () => {
      let result!: Awaited<ReturnType<typeof work>>;
      await native.withTransactionAsync(async () => {
        result = await work();
      });
      return result;
    }),
  };
}

/** Open (creating if needed) the app's database file and bring it up to the current schema. */
export async function openExpoDatabase(): Promise<Db> {
  const native = await openDatabaseAsync(DATABASE_NAME);
  await native.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = wrap(native);
  await migrate(db);
  return db;
}
