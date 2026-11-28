import { LiveChange } from '../../models/LiveChange';
import { LiveTable, RealtimeService } from '../RealtimeService';

interface Binding {
  config: { event: string; table: string; filter?: string };
  callback: (payload: unknown) => void;
}

const mockBindings: Binding[] = [];

jest.mock('../supabase', () => ({
  supabase: {
    channel: () => {
      const channel = {
        on: (_type: string, config: Binding['config'], callback: Binding['callback']) => {
          mockBindings.push({ config, callback });
          return channel;
        },
        subscribe: () => channel,
      };
      return channel;
    },
    removeChannel: () => {},
  },
}));

function listen(table: LiveTable) {
  mockBindings.length = 0;
  const changes: LiveChange<Record<string, unknown>>[] = [];
  RealtimeService.subscribe('trip-1', [{ table, onChange: (c) => changes.push(c) }], () => {});
  return changes;
}

describe('RealtimeService.subscribe', () => {
  it('filters new and edited rows to the trip', () => {
    listen('expenses');
    expect(mockBindings.map((b) => b.config)).toContainEqual(
      expect.objectContaining({ event: '*', table: 'expenses', filter: 'trip_id=eq.trip-1' }),
    );
  });

  // Supabase can't filter deletes: the old row holds only the primary key, so a filtered subscription never gets them.
  it('listens for deletes without a filter', () => {
    const changes = listen('expenses');
    const deletes = mockBindings.find((b) => b.config.event === 'DELETE');
    expect(deletes?.config.filter).toBeUndefined();

    deletes?.callback({ eventType: 'DELETE', old: { id: 'e1' }, new: {} });
    expect(changes).toEqual([{ type: 'delete', id: 'e1' }]);
  });

  it('watches a trip by its own id', () => {
    listen('trips');
    expect(mockBindings[0].config.filter).toBe('id=eq.trip-1');
  });

  it('reports which trip lost a member', () => {
    const changes = listen('trip_members');
    mockBindings
      .find((b) => b.config.event === 'DELETE')
      ?.callback({ eventType: 'DELETE', old: { trip_id: 'trip-2', user_id: 'u1' }, new: {} });
    expect(changes).toEqual([{ type: 'delete', id: 'trip-2' }]);
  });
});
