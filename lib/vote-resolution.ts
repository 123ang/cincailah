/** Voting time a fight can be started with. */
export const VOTE_MINUTES = [3, 5, 10, 15] as const;
export const DEFAULT_VOTE_MINUTES = 15;

/**
 * Opening countdown before voting opens. It gives open apps time to be pulled in,
 * and is added on top of the voting time rather than taken from it.
 */
export const FIGHT_INTRO_MS = 7000;

export interface VoteCount {
  optionId: string;
  restaurantId: string;
  count: number;
}

export function getVoteExpiry(constraints: unknown): Date | null {
  if (!constraints || typeof constraints !== 'object' || Array.isArray(constraints)) {
    return null;
  }

  const expiresAt = (constraints as Record<string, unknown>).expiresAt;
  if (typeof expiresAt !== 'string') return null;

  const expiry = new Date(expiresAt);
  return Number.isNaN(expiry.getTime()) ? null : expiry;
}

export function selectWinningOption(
  voteCounts: VoteCount[],
  random: () => number = Math.random,
): VoteCount | null {
  if (voteCounts.length === 0) return null;

  const maxVotes = Math.max(...voteCounts.map((vote) => vote.count));
  const tiedOptions = voteCounts.filter((vote) => vote.count === maxVotes);
  const index = Math.min(
    tiedOptions.length - 1,
    Math.floor(Math.max(0, random()) * tiedOptions.length),
  );

  return tiedOptions[index] ?? null;
}

/** Restaurant ids that shared the top vote count, when more than one did. */
export function getTiedRestaurantIds(voteCounts: VoteCount[]): string[] {
  if (voteCounts.length < 2) return [];
  const maxVotes = Math.max(...voteCounts.map((vote) => vote.count));
  const tied = voteCounts.filter((vote) => vote.count === maxVotes);
  return tied.length > 1 ? tied.map((vote) => vote.restaurantId) : [];
}

export function getTieBreak(constraints: unknown): string[] {
  if (!constraints || typeof constraints !== 'object' || Array.isArray(constraints)) return [];
  const ids = (constraints as Record<string, unknown>).tiedRestaurantIds;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

/**
 * A finalised fight puts every shop back in play, so only picks made after it
 * still count as "eaten recently". Expects the newest decision first.
 */
export function picksSinceLastFight(
  decisions: { modeUsed: string; chosenRestaurantId: string | null }[],
): string[] {
  const picks: string[] = [];
  for (const decision of decisions) {
    if (!decision.chosenRestaurantId) continue;
    if (decision.modeUsed === 'we_fight') break;
    picks.push(decision.chosenRestaurantId);
  }
  return picks;
}

/** Fair shuffle (sorting by a random number favours some positions). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** The member who started the vote or the group owner may close it early. */
export function canFinalizeVote({
  userId,
  decisionCreatorId,
  groupOwnerId,
}: {
  userId: string;
  decisionCreatorId: string;
  groupOwnerId: string | null | undefined;
}): boolean {
  return userId === decisionCreatorId || (Boolean(groupOwnerId) && userId === groupOwnerId);
}
