import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { fightPath } from '@/lib/fight-events';
import { leftFightCookie } from '@/lib/fight-exit';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { requireGroupMembership } from '@/lib/group-access';
import { findActiveGroupVote } from '@/lib/vote-session';

/**
 * Every page inside a group starts here: signed in, a member of the group, and while
 * a fight is live, sent to the fight. Only that fight's own page (`fightId`) stays open,
 * and all pages do for someone who tapped Exit there.
 *
 * `liveFightId` is only ever a fight this person left, or the one they are at.
 *
 * Call it outside try/catch: `redirect()` works by throwing.
 */
export async function openGroupPage(groupId: string, fightId?: string) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    redirect('/login?redirect=' + encodeURIComponent(`/group/${groupId}`));
  }
  if (!isUuid(groupId) || !(await requireGroupMembership(session.userId, groupId))) {
    redirect('/groups?error=forbidden');
  }
  const live = await findActiveGroupVote(prisma, groupId);
  if (live && live.id !== fightId && !(await cookies()).has(leftFightCookie(live.id))) {
    redirect(fightPath({ groupId, decisionId: live.id }));
  }

  return { userId: session.userId, displayName: session.displayName || 'User', liveFightId: live?.id };
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
