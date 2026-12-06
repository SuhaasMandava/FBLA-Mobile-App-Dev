import { TripStage } from './TripModel';

/**
 * The planning stage: before a trip has a destination, members suggest ideas (where to go and what
 * to do there), the organizer opens voting, and the idea with the most votes becomes the trip.
 * Pure data: no React, no database.
 */
export interface TripIdea {
  id: string;
  tripId: string;
  /** Where to go, e.g. "San Diego, CA". Becomes the trip's destination if it wins. */
  destination: string;
  /** What the group would do there. May be empty. */
  plan: string;
  /** A rough cost per person, in cents; null when the suggester didn't guess. */
  estCostCents: number | null;
  /** Null if the person who suggested it deleted their account. */
  createdBy: string | null;
  createdAt: string;
  /** Votes from people still on the trip. */
  votes: number;
}

export interface IdeaRow {
  id: string;
  trip_id: string;
  destination: string;
  plan: string;
  est_cost_cents: number | null;
  created_by: string | null;
  created_at: string;
  votes: number;
}

export interface NewIdea {
  destination: string;
  plan: string;
  estCostCents: number | null;
}

/** Everything the Idea Board shows for one trip. */
export interface IdeaBoard {
  stage: TripStage;
  ideas: TripIdea[];
  /** The idea the signed-in person voted for, if they have. */
  myVoteIdeaId: string | null;
  /** How many members have voted so far. */
  votedCount: number;
  /** The idea that won, once voting is closed. */
  chosenIdeaId: string | null;
}

export const EMPTY_IDEA_BOARD: IdeaBoard = {
  stage: 'planned',
  ideas: [],
  myVoteIdeaId: null,
  votedCount: 0,
  chosenIdeaId: null,
};

/** Voting needs a real choice. */
export const MIN_IDEAS_TO_VOTE = 2;
export const IDEA_DESTINATION_MAX = 80;
export const IDEA_PLAN_MAX = 500;

export const IdeaModel = {
  fromRow(row: IdeaRow): TripIdea {
    return {
      id: row.id,
      tripId: row.trip_id,
      destination: row.destination,
      plan: row.plan ?? '',
      estCostCents: row.est_cost_cents ?? null,
      createdBy: row.created_by ?? null,
      createdAt: row.created_at,
      votes: row.votes ?? 0,
    };
  },

  /** The ideas with the most votes: one means a clear winner, more means a tie the organizer breaks. */
  leaders(ideas: TripIdea[]): TripIdea[] {
    if (ideas.length === 0) return [];
    const top = Math.max(...ideas.map((i) => i.votes));
    return ideas.filter((i) => i.votes === top);
  },

  /** Nobody may vote for their own idea. */
  canVoteFor(idea: TripIdea, userId: string | null): boolean {
    return userId !== null && idea.createdBy !== userId;
  },

  /** True when every idea on the board is this person's own, so they have nothing to vote for. */
  hasNothingToVoteFor(ideas: TripIdea[], userId: string | null): boolean {
    return ideas.every((i) => !IdeaModel.canVoteFor(i, userId));
  },

  /** Ideas ordered for showing: most votes first while voting or after, otherwise oldest first (ties keep their order). */
  sorted(ideas: TripIdea[], stage: TripStage): TripIdea[] {
    const byAge = [...ideas].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return stage === 'ideas' ? byAge : byAge.sort((a, b) => b.votes - a.votes);
  },

  /** "1 vote", "3 votes". */
  votesLabel(votes: number): string {
    return votes === 1 ? '1 vote' : `${votes} votes`;
  },
};
