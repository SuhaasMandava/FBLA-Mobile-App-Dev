import { LiveChange } from '../../../models/LiveChange';
import { Filter, isArrayOp, Row, Store, Write } from '../Store';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function matches(row: Row, filters: Filter[]): boolean {
  return filters.every((f) => {
    const v = row[f.field];
    return f.op === '==' ? same(v, f.value) : Array.isArray(v) && v.some((x) => same(x, f.value));
  });
}

/** A Firestore stand-in that lives in memory, for tests. Follows the same rules: `update` needs the document to exist. */
export function createMemoryStore(): Store {
  const cols = new Map<string, Map<string, Row>>();
  const col = (name: string) => {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name)!;
  };
  const listeners = new Set<{ col: string; filters: Filter[]; onChange: (c: LiveChange<Row>) => void }>();
  const copy = (row: Row): Row => JSON.parse(JSON.stringify(row));

  function apply(current: Row, patch: Row): Row {
    const next = { ...current };
    for (const [key, value] of Object.entries(patch)) {
      if (isArrayOp(value)) {
        const list = Array.isArray(next[key]) ? [...(next[key] as unknown[])] : [];
        if (value.__arrayOp === 'union') {
          for (const v of value.values) if (!list.some((x) => same(x, v))) list.push(v);
          next[key] = list;
        } else {
          next[key] = list.filter((x) => !value.values.some((v) => same(x, v)));
        }
      } else if (value !== undefined) {
        next[key] = value;
      }
    }
    return next;
  }

  return {
    async get<T = Row>(name: string, id: string) {
      const row = col(name).get(id);
      return row ? (copy(row) as T) : null;
    },

    async query<T = Row>(name: string, filters: Filter[]) {
      return [...col(name).values()].filter((row) => matches(row, filters)).map((r) => copy(r) as T);
    },

    async write(writes: Write[]) {
      // Check everything first so a failure leaves nothing half-written.
      for (const w of writes) {
        if (w.type === 'update' && !col(w.col).has(w.id)) throw new Error(`No document ${w.col}/${w.id} to update`);
      }
      const events: { col: string; change: LiveChange<Row>; row: Row | null }[] = [];
      for (const w of writes) {
        const docs = col(w.col);
        if (w.type === 'delete') {
          const old = docs.get(w.id);
          if (old) {
            docs.delete(w.id);
            events.push({ col: w.col, change: { type: 'delete', id: w.id }, row: old });
          }
        } else {
          const next = w.type === 'set' ? apply({}, w.data) : apply(docs.get(w.id)!, w.data);
          next.id = w.id;
          docs.set(w.id, next);
          events.push({ col: w.col, change: { type: 'upsert', row: copy(next) }, row: next });
        }
      }
      for (const e of events) {
        for (const l of listeners) {
          if (l.col === e.col && (e.change.type === 'delete' || matches(e.row!, l.filters))) l.onChange(e.change);
        }
      }
    },

    subscribe(name, filters, onChange, onStatus) {
      const listener = { col: name, filters, onChange };
      listeners.add(listener);
      onStatus('live');
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
