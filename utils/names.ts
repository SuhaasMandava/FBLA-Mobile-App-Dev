import { Trip, TripModel } from '../models/TripModel';

/** "Alex Rivera" → "AR", "madonna" → "M"; "?" when there's no name to go on. */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return (first + last).toUpperCase();
}

const former = (trip: Trip, userId: string) => trip.formerMembers?.find((m) => m.userId === userId);

/** The stored name, for avatars. Covers people who left but are still part of the trip's money. */
export function displayNameOf(trip: Trip, userId: string): string | null {
  return (trip.members.find((m) => m.userId === userId) ?? former(trip, userId))?.displayName ?? null;
}

/** "You", the member's name, "Noa (left)" for someone who has left, or "Former member" if their name is gone too. */
export function personName(trip: Trip, id: string, me: string | null): string {
  if (id === me) return 'You';
  const member = trip.members.find((m) => m.userId === id);
  if (member) return TripModel.memberName(member);
  const name = former(trip, id)?.displayName;
  return name ? `${name} (left)` : 'Former member';
}
