import type { FightEmoji } from '@/lib/fight-emoji';

/**
 * Who has the app open, who is at a fight, and the emoji they throw.
 *
 * Kept in memory on purpose: it only matters for a few seconds and the app runs
 * as one process. Votes and results never depend on it, so with several
 * processes people would only miss some emoji and green dots.
 */
export type FightReaction = { id: number; userId: string; emoji: FightEmoji };

type Room = {
  seen: Map<string, number>;
  reactions: (FightReaction & { at: number })[];
  touchedAt: number;
};

type LiveState = { online: Map<string, number>; rooms: Map<string, Room>; nextId: number };

const store = globalThis as unknown as { cincailahFightLive?: LiveState };
const state = (store.cincailahFightLive ??= {
  online: new Map(),
  rooms: new Map(),
  // Starts from the clock so ids keep rising after a restart and open pages
  // do not mistake new emoji for ones they have already shown.
  nextId: Date.now(),
});

/** Pages check in every 1.5–2.5 s; three missed checks means they left. */
const HERE_MS = 8_000;
const REACTION_MS = 6_000;
const REACTIONS_PER_PERSON = 10;

function room(fightId: string, now: number): Room {
  for (const [id, other] of state.rooms) {
    if (now - other.touchedAt > 30 * 60_000) state.rooms.delete(id);
  }
  let found = state.rooms.get(fightId);
  if (!found) {
    found = { seen: new Map(), reactions: [], touchedAt: now };
    state.rooms.set(fightId, found);
  }
  found.touchedAt = now;
  return found;
}

function recent(seen: Map<string, number>, now: number): string[] {
  for (const [userId, at] of seen) if (now - at > HERE_MS) seen.delete(userId);
  return [...seen.keys()];
}

export function markOnline(userId: string, now = Date.now()) {
  state.online.set(userId, now);
}

export function whoIsOnline(userIds: string[], now = Date.now()): string[] {
  const online = new Set(recent(state.online, now));
  return userIds.filter((id) => online.has(id));
}

/** Checks a member in at a fight and returns what is going on there. */
export function joinFight(fightId: string, userId: string, now = Date.now()) {
  markOnline(userId, now);
  const here = room(fightId, now);
  here.seen.set(userId, now);
  here.reactions = here.reactions.filter((reaction) => now - reaction.at < REACTION_MS);
  return {
    here: recent(here.seen, now),
    reactions: here.reactions.map(({ id, userId: from, emoji }) => ({ id, userId: from, emoji })),
  };
}

/** Returns null when one person is throwing too many. */
export function throwEmoji(
  fightId: string,
  userId: string,
  emoji: FightEmoji,
  now = Date.now(),
): FightReaction | null {
  const here = room(fightId, now);
  const mine = here.reactions.filter((r) => r.userId === userId && now - r.at < REACTION_MS);
  if (mine.length >= REACTIONS_PER_PERSON) return null;
  const reaction = { id: (state.nextId += 1), userId, emoji };
  here.reactions.push({ ...reaction, at: now });
  return reaction;
}
