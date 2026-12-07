import {
  arrayRemove as fsArrayRemove,
  arrayUnion as fsArrayUnion,
  collection,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { LiveChange } from '../../models/LiveChange';
import { UserFacingError } from '../errors';
import { NetworkService } from '../NetworkService';
import { firestoreDb } from './firebase';
import { Filter, isArrayOp, Row, Store, Write } from './Store';

/** Firestore refuses `undefined`; the app means "nothing" by it. */
function clean(data: Row): DocumentData {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => {
        if (isArrayOp(value)) {
          return [key, value.__arrayOp === 'union' ? fsArrayUnion(...value.values) : fsArrayRemove(...value.values)];
        }
        return [key, value];
      }),
  );
}

const BATCH_LIMIT = 450; // Firestore allows 500 writes per batch

function toQuery(col: string, filters: Filter[]) {
  return query(collection(firestoreDb(), col), ...filters.map((f) => where(f.field, f.op, f.value)));
}

export function createFirestoreStore(): Store {
  return {
    async get<T = Row>(col: string, id: string): Promise<T | null> {
      const snap = await getDoc(doc(firestoreDb(), col, id));
      return snap.exists() ? ({ ...snap.data(), id: snap.id } as T) : null;
    },

    async query<T = Row>(col: string, filters: Filter[]): Promise<T[]> {
      const snap = await getDocs(toQuery(col, filters));
      return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
    },

    async write(writes: Write[]): Promise<void> {
      // Offline, Firestore would hold the save until a connection returns and the screen would wait
      // with it. Say so at once instead.
      if (!NetworkService.isOnlineNow()) {
        throw new UserFacingError("You're offline. Connect to the internet and try again.");
      }
      const db = firestoreDb();
      // Most saves are a handful of writes in one batch. Only a huge delete is split up.
      for (let i = 0; i < writes.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        for (const w of writes.slice(i, i + BATCH_LIMIT)) {
          const ref = doc(db, w.col, w.id);
          if (w.type === 'set') batch.set(ref, clean(w.data));
          else if (w.type === 'update') batch.update(ref, clean(w.data));
          else batch.delete(ref);
        }
        await batch.commit();
      }
    },

    subscribe(col, filters, onChange, onStatus) {
      // The first snapshot is everything already there, which the screens loaded themselves: skip it.
      let first = true;
      return onSnapshot(
        toQuery(col, filters),
        (snap) => {
          onStatus('live');
          if (first) {
            first = false;
            return;
          }
          for (const change of snap.docChanges()) {
            // This phone's own save arrives here before the save call returns; the screen adds it itself.
            if (change.doc.metadata.hasPendingWrites) continue;
            const next: LiveChange<Row> =
              change.type === 'removed'
                ? { type: 'delete', id: change.doc.id }
                : { type: 'upsert', row: { ...change.doc.data(), id: change.doc.id } };
            onChange(next);
          }
        },
        () => onStatus('down'),
      );
    },
  };
}
