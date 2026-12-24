import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveUserId } from '@/lib/session';
import { reportError } from '@/lib/logger';
import { getVoteExpiry } from '@/lib/vote-resolution';
import { requireGroupMembership } from '@/lib/group-access';
import { markOnline, whoIsOnline } from '@/lib/fight-live';

/**
 * GET /api/vote/active — the fights running right now in any of my groups.
 * Every open page asks this every few seconds, which is how people get pulled in.
 *
 * `?group=<id>` adds which of its members have the app open; `?away=1` is a page in a
 * background tab, which does not count as open.
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await resolveUserId(request);
    // Not an error: public pages such as Solo ask too.
    if (!userId) return NextResponse.json({ signedIn: false, fights: [] });

    const { searchParams } = new URL(request.url);
    if (!searchParams.has('away')) markOnline(userId);

    const groupId = searchParams.get('group');
    let online: string[] | undefined;
    if (groupId && (await requireGroupMembership(userId, groupId))) {
      const members = await prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } });
      online = whoIsOnline(members.map((member) => member.userId));
    }

    const now = new Date();
    const open = await prisma.lunchDecision.findMany({
      where: {
        modeUsed: 'we_fight',
        chosenRestaurantId: null,
        createdAt: { gte: new Date(now.getTime() - 60 * 60_000) },
        group: { members: { some: { userId } } },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        groupId: true,
        constraintsUsed: true,
        group: { select: { name: true } },
        creator: { select: { id: true, displayName: true } },
      },
    });

    const fights = open
      .map((vote) => ({
        decisionId: vote.id,
        groupId: vote.groupId,
        groupName: vote.group?.name ?? '',
        startedBy: { id: vote.creator.id, displayName: vote.creator.displayName },
        msLeft: (getVoteExpiry(vote.constraintsUsed) ?? now).getTime() - now.getTime(),
      }))
      .filter((fight) => fight.msLeft > 0);

    return NextResponse.json({ signedIn: true, fights, online });
  } catch (error) {
    reportError(error, { route: 'vote/active' });
    return NextResponse.json({ error: 'Failed to check for votes' }, { status: 500 });
  }
}
