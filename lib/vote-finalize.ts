import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  getTieBreak,
  getTiedRestaurantIds,
  getVoteExpiry,
  selectWinningOption,
} from '@/lib/vote-resolution';

export type ResolveVoteResult =
  | { status: 'resolved'; winner: Prisma.RestaurantGetPayload<object> | null; tiedRestaurantIds: string[] }
  | { status: 'open' }
  | { status: 'no_votes' }
  | { status: 'not_found' }
  | { status: 'invalid'; error: string };

/**
 * Holds the vote's row until the transaction ends. Ballots and the final count both
 * take it, so a last-second vote is either counted or refused, never lost.
 */
export async function lockVote(tx: Prisma.TransactionClient, decisionId: string) {
  await tx.$queryRaw`SELECT id FROM lunch_decisions WHERE id = ${decisionId}::uuid FOR UPDATE`;
}

/** A vote that already has its result keeps it, even if the winning shop was deleted afterwards. */
export function isVoteFinished(decision: { chosenRestaurantId: string | null; constraintsUsed: unknown }) {
  if (decision.chosenRestaurantId) return true;
  const constraints = decision.constraintsUsed as Record<string, unknown> | null;
  return Array.isArray(constraints?.tiedRestaurantIds);
}

/**
 * Picks the winner of a We Fight vote: most votes wins, ties are broken at random
 * (every tied option has the same chance; the group owner gets no extra weight).
 * `closeNow` ends voting immediately (the Finalise button); otherwise the vote
 * must already be past its expiry. `skipIfNoVotes` leaves a vote nobody took part
 * in without a result instead of recording a random shop.
 */
export async function resolveVote(
  decisionId: string,
  { closeNow = false, skipIfNoVotes = false } = {},
): Promise<ResolveVoteResult> {
  return prisma.$transaction(async (tx) => {
    await lockVote(tx, decisionId);
    const decision = await tx.lunchDecision.findUnique({
      where: { id: decisionId },
      include: {
        chosenRestaurant: true,
        decisionOptions: { include: { votes: { select: { vote: true } } } },
      },
    });
    if (!decision) return { status: 'not_found' };

    if (isVoteFinished(decision)) {
      return {
        status: 'resolved',
        winner: decision.chosenRestaurant,
        tiedRestaurantIds: getTieBreak(decision.constraintsUsed),
      };
    }

    const expiresAt = getVoteExpiry(decision.constraintsUsed);
    if (!expiresAt) return { status: 'invalid', error: 'Vote has no valid expiry' };
    const now = new Date();
    if (!closeNow && now.getTime() <= expiresAt.getTime()) return { status: 'open' };

    const counts = decision.decisionOptions.map((option) => ({
      optionId: option.id,
      restaurantId: option.restaurantId,
      count: option.votes.filter((vote) => vote.vote === 'yes').length,
    }));
    if (skipIfNoVotes && counts.every((option) => option.count === 0)) return { status: 'no_votes' };
    const winningOption = selectWinningOption(counts);
    if (!winningOption) return { status: 'invalid', error: 'Vote has no options' };
    const tiedRestaurantIds = getTiedRestaurantIds(counts);

    const resolved = await tx.lunchDecision.update({
      where: { id: decisionId },
      data: {
        chosenRestaurantId: winningOption.restaurantId,
        constraintsUsed: {
          ...((decision.constraintsUsed ?? {}) as Record<string, unknown>),
          ...(closeNow && now < expiresAt ? { expiresAt: now.toISOString(), closedEarly: true } : {}),
          tiedRestaurantIds,
        } as Prisma.InputJsonValue,
      },
      select: { chosenRestaurant: true },
    });
    return { status: 'resolved', winner: resolved.chosenRestaurant, tiedRestaurantIds };
  });
}
