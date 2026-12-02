import { ItineraryItem, ItineraryModel } from '../ItineraryModel';

const item = (id: string, day: string, time: string | null, sortOrder: number): ItineraryItem => ({
  id,
  tripId: 'trip',
  day,
  title: id,
  time,
  location: null,
  notes: null,
  sortOrder,
  createdBy: null,
});

const ids = (items: ItineraryItem[]) => items.map((i) => i.id);

describe('upcoming', () => {
  const NOW = new Date(2027, 2, 2, 20, 0); // Mar 2, 8 PM
  const plan = [
    item('yesterday', '2027-03-01', '23:00', 1),
    item('breakfast', '2027-03-02', '07:00', 1),
    item('anytime', '2027-03-02', null, 2),
    item('now', '2027-03-02', '20:00', 3),
    item('late', '2027-03-02', '22:00', 4),
    item('tomorrow', '2027-03-03', '06:00', 1),
  ];

  it("leaves out earlier days and today's activities that have already started", () => {
    expect(ids(ItineraryModel.upcoming(plan, NOW, 10))).toEqual(['anytime', 'now', 'late', 'tomorrow']);
  });

  it('drops an activity the minute after it starts', () => {
    expect(ids(ItineraryModel.upcoming(plan, new Date(2027, 2, 2, 20, 1), 10))).toEqual(['anytime', 'late', 'tomorrow']);
  });

  it('is empty once everything has passed, and honours the limit', () => {
    expect(ItineraryModel.upcoming(plan, new Date(2027, 2, 4, 9, 0), 10)).toEqual([]);
    expect(ids(ItineraryModel.upcoming(plan, NOW, 2))).toEqual(['anytime', 'now']);
  });
});

describe('placeByTime', () => {
  const DAY = '2027-03-02';
  const base = [
    item('morning', DAY, '07:00', 1),
    item('beach', DAY, null, 2),
    item('dinner', DAY, '18:00', 3),
    item('other', '2027-03-03', '05:00', 1),
  ];
  const added = (time: string | null) => [...base, item('added', DAY, time, 4)];

  it('puts a new earlier activity before the first one that starts later', () => {
    expect(ItineraryModel.placeByTime(added('08:00'), 'added')).toEqual(['morning', 'beach', 'added', 'dinner']);
    expect(ItineraryModel.placeByTime(added('06:00'), 'added')).toEqual(['added', 'morning', 'beach', 'dinner']);
  });

  it('leaves the latest activity, or one with no time, at the end', () => {
    expect(ItineraryModel.placeByTime(added('21:00'), 'added')).toBeNull();
    expect(ItineraryModel.placeByTime(added(null), 'added')).toBeNull();
  });

  it('moves a retimed activity only when its place no longer fits', () => {
    const retime = (time: string) => base.map((i) => (i.id === 'morning' ? { ...i, time } : i));
    expect(ItineraryModel.placeByTime(retime('09:00'), 'morning')).toBeNull();
    expect(ItineraryModel.placeByTime(retime('20:00'), 'morning')).toEqual(['beach', 'dinner', 'morning']);
  });

  it('renumbers only the listed activities', () => {
    const next = ItineraryModel.renumber(added('06:00'), ['added', 'morning', 'beach', 'dinner']);
    expect(ids(ItineraryModel.forDay(next, DAY))).toEqual(['added', 'morning', 'beach', 'dinner']);
    expect(next.find((i) => i.id === 'other')?.sortOrder).toBe(1);
  });
});
