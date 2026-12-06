import {
  EMPTY_IDEA_BOARD,
  IDEA_DESTINATION_MAX,
  IDEA_PLAN_MAX,
  IdeaBoard,
  IdeaModel,
  IdeaRow,
  MIN_IDEAS_TO_VOTE,
  NewIdea,
  TripIdea,
} from '../models/IdeaModel';
import { Trip, TripStage } from '../models/TripModel';
import { Db, getDatabase } from './db/Database';
import { isAuthorOrOrganizer, isMember, isOrganizer, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';
import { TripService } from './TripService';

const NOT_ORGANIZER = 'Only the trip organizer can do that.';

async function tripStage(db: Db, tripId: string): Promise<TripStage | null> {
  const row = await db.first<{ stage: TripStage }>('SELECT stage FROM trips WHERE id = ?', [tripId]);
  return row?.stage ?? null;
}

/** Ideas with their vote counts. Votes from people who have left the trip don't count. */
async function loadIdeas(db: Db, tripId: string): Promise<TripIdea[]> {
  const rows = await db.all<IdeaRow>(
    `SELECT i.*, (
        SELECT COUNT(*) FROM idea_votes v
          JOIN trip_members m ON m.trip_id = v.trip_id AND m.user_id = v.voter_id
         WHERE v.idea_id = i.id
     ) AS votes
       FROM trip_ideas i WHERE i.trip_id = ? ORDER BY i.created_at, i.rowid`,
    [tripId],
  );
  return rows.map(IdeaModel.fromRow);
}

function cleanIdea(input: NewIdea): NewIdea {
  const destination = input.destination.trim();
  const plan = input.plan.trim();
  if (!destination) throw new TripServiceError('invalid_idea', 'Say where the group could go.');
  if (destination.length > IDEA_DESTINATION_MAX) {
    throw new TripServiceError('invalid_idea', `Keep the place under ${IDEA_DESTINATION_MAX} characters.`);
  }
  if (plan.length > IDEA_PLAN_MAX) {
    throw new TripServiceError('invalid_idea', `Keep the plan under ${IDEA_PLAN_MAX} characters.`);
  }
  if (input.estCostCents !== null && (!Number.isInteger(input.estCostCents) || input.estCostCents < 0)) {
    throw new TripServiceError('invalid_idea', 'Enter a cost like 400, or leave it blank.');
  }
  return { destination, plan, estCostCents: input.estCostCents };
}

export const IdeaService = {
  /** The Idea Board for a trip: its stage, every idea with votes, and how the signed-in person voted. */
  async getBoard(tripId: string): Promise<IdeaBoard> {
    const db = await getDatabase();
    const uid = Session.get();
    if (!(await isMember(db, tripId, uid))) return EMPTY_IDEA_BOARD;
    const trip = await db.first<{ stage: TripStage; chosen_idea_id: string | null }>(
      'SELECT stage, chosen_idea_id FROM trips WHERE id = ?',
      [tripId],
    );
    const mine = await db.first<{ idea_id: string }>('SELECT idea_id FROM idea_votes WHERE trip_id = ? AND voter_id = ?', [
      tripId,
      uid,
    ]);
    const voted = await db.first<{ n: number }>(
      `SELECT COUNT(*) AS n FROM idea_votes v
         JOIN trip_members m ON m.trip_id = v.trip_id AND m.user_id = v.voter_id
        WHERE v.trip_id = ?`,
      [tripId],
    );
    return {
      stage: trip?.stage ?? 'planned',
      ideas: await loadIdeas(db, tripId),
      myVoteIdeaId: mine?.idea_id ?? null,
      votedCount: voted?.n ?? 0,
      chosenIdeaId: trip?.chosen_idea_id ?? null,
    };
  },

  /** Suggest a place and what to do there. Any member may, while the trip is collecting ideas. */
  async addIdea(tripId: string, input: NewIdea): Promise<void> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId);
    const idea = cleanIdea(input);
    await db.transaction(async () => {
      if ((await tripStage(db, tripId)) !== 'ideas') {
        throw new TripServiceError('ideas_closed', 'Voting has started, so new ideas are closed.');
      }
      await db.run(
        `INSERT INTO trip_ideas (id, trip_id, destination, plan, est_cost_cents, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [newId(), tripId, idea.destination, idea.plan, idea.estCostCents, uid, nowIso()],
      );
    });
  },

  /** Take an idea back. Only whoever suggested it, or the organizer, may, and only before voting starts. */
  async deleteIdea(ideaId: string): Promise<void> {
    const db = await getDatabase();
    const idea = await db.first<{ trip_id: string; created_by: string | null }>(
      'SELECT trip_id, created_by FROM trip_ideas WHERE id = ?',
      [ideaId],
    );
    const uid = Session.get();
    if (!idea || !uid || !(await isAuthorOrOrganizer(db, idea.trip_id, idea.created_by, uid))) {
      throw new TripServiceError('not_permitted', 'Only whoever suggested this idea, or the organizer, can delete it.');
    }
    await db.transaction(async () => {
      if ((await tripStage(db, idea.trip_id)) !== 'ideas') {
        throw new TripServiceError('ideas_closed', "Voting has started, so ideas can't be removed.");
      }
      await db.run('DELETE FROM trip_ideas WHERE id = ?', [ideaId]);
    });
  },

  /** Organizer only: lock the ideas and open voting. Needs at least two ideas to choose from. */
  async startVoting(tripId: string): Promise<Trip> {
    const db = await getDatabase();
    if (!(await isOrganizer(db, tripId, Session.get()))) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    await db.transaction(async () => {
      if ((await tripStage(db, tripId)) !== 'ideas') {
        throw new TripServiceError('wrong_stage', 'Voting has already started.');
      }
      const count = await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM trip_ideas WHERE trip_id = ?', [tripId]);
      if ((count?.n ?? 0) < MIN_IDEAS_TO_VOTE) {
        throw new TripServiceError('not_enough_ideas', `Voting needs at least ${MIN_IDEAS_TO_VOTE} ideas to choose from.`);
      }
      await db.run("UPDATE trips SET stage = 'voting' WHERE id = ?", [tripId]);
    });
    return TripService.getTrip(tripId);
  },

  /** Vote for an idea, or move your vote to another one. One vote each, never for your own idea. */
  async vote(tripId: string, ideaId: string): Promise<void> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId);
    await db.transaction(async () => {
      if ((await tripStage(db, tripId)) !== 'voting') {
        throw new TripServiceError('wrong_stage', "Voting isn't open right now.");
      }
      const idea = await db.first<{ created_by: string | null }>(
        'SELECT created_by FROM trip_ideas WHERE id = ? AND trip_id = ?',
        [ideaId, tripId],
      );
      if (!idea) throw new TripServiceError('idea_not_found', 'That idea was removed.');
      if (idea.created_by === uid) throw new TripServiceError('own_idea', "You can't vote for your own idea.");
      await db.run(
        `INSERT INTO idea_votes (trip_id, voter_id, idea_id, created_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (trip_id, voter_id) DO UPDATE SET idea_id = excluded.idea_id, created_at = excluded.created_at`,
        [tripId, uid, ideaId, nowIso()],
      );
    });
  },

  /**
   * Organizer only: close voting. The idea with the most votes becomes the trip's destination. On a tie,
   * pass `winnerId` (one of the tied ideas) to break it; without it a tie is refused.
   */
  async closeVoting(tripId: string, winnerId?: string): Promise<Trip> {
    const db = await getDatabase();
    if (!(await isOrganizer(db, tripId, Session.get()))) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    await db.transaction(async () => {
      if ((await tripStage(db, tripId)) !== 'voting') {
        throw new TripServiceError('wrong_stage', "Voting isn't open right now.");
      }
      const leaders = IdeaModel.leaders(await loadIdeas(db, tripId));
      let winner = leaders.length === 1 ? leaders[0] : undefined;
      if (winnerId !== undefined) {
        winner = leaders.find((i) => i.id === winnerId);
        if (!winner) throw new TripServiceError('not_a_leader', 'Pick one of the ideas with the most votes.');
      }
      if (!winner) throw new TripServiceError('vote_tie', "It's a tie. Pick the winner from the tied ideas.");
      await db.run("UPDATE trips SET stage = 'planned', destination = ?, chosen_idea_id = ? WHERE id = ?", [
        winner.destination,
        winner.id,
        tripId,
      ]);
    });
    return TripService.getTrip(tripId);
  },
};
