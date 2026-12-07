/**
 * The one door to the cloud database. Services talk to this small interface, never to Firestore
 * directly, so the same code runs in the app (Firestore, see `firestoreStore.ts`) and in tests
 * (a Map in memory, see `testing/memoryStore.ts`).
 *
 * Every document keeps the snake_case column names the models read, and carries its own `id`.
 * Collections are flat (`expenses`, `tickets`...) and each child document names its trip in
 * `trip_id`, so a document can be fetched by id alone.
 */
import { LiveChange } from '../../models/LiveChange';

export type Row = Record<string, unknown>;

export interface Filter {
  field: string;
  op: '==' | 'array-contains';
  value: unknown;
}

/** Special values inside an `update`: add to or remove from an array field without reading it first. */
export interface ArrayOp {
  __arrayOp: 'union' | 'remove';
  values: unknown[];
}
export const arrayUnion = (...values: unknown[]): ArrayOp => ({ __arrayOp: 'union', values });
export const arrayRemove = (...values: unknown[]): ArrayOp => ({ __arrayOp: 'remove', values });
export const isArrayOp = (v: unknown): v is ArrayOp =>
  typeof v === 'object' && v !== null && '__arrayOp' in (v as Record<string, unknown>);

export type Write =
  | { type: 'set'; col: string; id: string; data: Row }
  | { type: 'update'; col: string; id: string; data: Row }
  | { type: 'delete'; col: string; id: string };

export const setDoc = (col: string, id: string, data: Row): Write => ({ type: 'set', col, id, data: { ...data, id } });
export const updateDoc = (col: string, id: string, data: Row): Write => ({ type: 'update', col, id, data });
export const deleteDoc = (col: string, id: string): Write => ({ type: 'delete', col, id });

export type StoreStatus = 'live' | 'down';

export interface Store {
  get<T = Row>(col: string, id: string): Promise<T | null>;
  /** Every document whose fields match all the filters (no ordering: callers sort). */
  query<T = Row>(col: string, filters: Filter[]): Promise<T[]>;
  /** All-or-nothing: if one write fails, none is applied. `update` fails if the document is missing. */
  write(writes: Write[]): Promise<void>;
  /** Be told about every change to matching documents. Returns a function that stops listening. */
  subscribe(
    col: string,
    filters: Filter[],
    onChange: (change: LiveChange<Row>) => void,
    onStatus: (status: StoreStatus) => void,
  ): () => void;
}

let current: Store | null = null;
let opening: Promise<Store> | null = null;

/** Tests hand in their own store; the app never calls this. */
export function setStore(store: Store | null): void {
  current = store;
  opening = null;
}

/** The ready store. Firestore is only loaded when first needed. */
export function getStore(): Promise<Store> {
  if (current) return Promise.resolve(current);
  opening ??= import('./firestoreStore').then(({ createFirestoreStore }) => {
    current = createFirestoreStore();
    return current;
  });
  opening = opening.catch((e) => {
    opening = null; // let the next call try again
    throw e;
  });
  return opening;
}
