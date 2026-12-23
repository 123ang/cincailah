import { prisma } from '@/lib/prisma';
import { reportError } from '@/lib/logger';
import { resolveVote } from '@/lib/vote-finalize';
import { getVoteExpiry } from '@/lib/vote-resolution';

const store = globalThis as unknown as { cincailahVoteTimers?: Map<string, NodeJS.Timeout> };
const timers = (store.cincailahVoteTimers ??= new Map());

/**
 * Records the result when time is up even if everyone has closed the page.
 * (Open pages also ask for the result themselves; whoever is first wins.)
 */
export function finishVoteOnTime(decisionId: string, expiresAt: Date) {
  clearTimeout(timers.get(decisionId));
  const timer = setTimeout(
    () => {
      timers.delete(decisionId);
      resolveVote(decisionId, { skipIfNoVotes: true }).catch((error) =>
        reportError(error, { job: 'vote-timer', decisionId }),
      );
    },
    Math.max(0, expiresAt.getTime() - Date.now()) + 250,
  );
  timer.unref();
  timers.set(decisionId, timer);
}

/** Timers do not survive a restart, so pick up the votes from the last day again. */
export async function resumeVoteTimers() {
  const open = await prisma.lunchDecision.findMany({
    where: {
      modeUsed: 'we_fight',
      chosenRestaurantId: null,
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) },
    },
    select: { id: true, constraintsUsed: true },
  });
  for (const vote of open) {
    const expiresAt = getVoteExpiry(vote.constraintsUsed);
    if (expiresAt) finishVoteOnTime(vote.id, expiresAt);
  }
}
