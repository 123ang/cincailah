import { NextRequest, NextResponse, after } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveUserId } from '@/lib/session';
import { sendEmail } from '@/lib/email';
import { trackEvent } from '@/lib/analytics';
import { requireGroupMembership } from '@/lib/group-access';
import { getEligibleRestaurants } from '@/lib/decision-service';
import { StartVoteSchema, zodError } from '@/lib/schemas';
import { reportError, logger } from '@/lib/logger';
import { escapeHtml } from '@/lib/security';
import { findActiveGroupVote, getVoteStartResponse } from '@/lib/vote-session';
import { DEFAULT_VOTE_MINUTES, FIGHT_INTRO_MS, shuffle } from '@/lib/vote-resolution';
import { finishVoteOnTime } from '@/lib/vote-timer';

export async function POST(request: NextRequest) {
  try {
    const userId = await resolveUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = StartVoteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(zodError(parsed.error), { status: 400 });
    }

    const { groupId, filters, minutes = DEFAULT_VOTE_MINUTES } = parsed.data;

    const membership = await requireGroupMembership(userId, groupId);
    if (!membership) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const activeVote = await findActiveGroupVote(prisma, groupId);
    if (activeVote) {
      return NextResponse.json(getVoteStartResponse(activeVote));
    }

    const { group, candidates } = await getEligibleRestaurants({
      groupId,
      userId,
      filters,
      mode: 'we_fight',
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    if (candidates.length < 3) {
      return NextResponse.json(
        {
          error: 'Need at least 3 restaurants to start voting. Add more or relax filters.',
        },
        { status: 400 }
      );
    }

    const fighters = shuffle(candidates).slice(0, 5);

    const started = await prisma.$transaction(async (tx) => {
      // Two people tapping Start together must land in the same fight.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
      const live = await findActiveGroupVote(tx, groupId);
      if (live) return { live };

      const expiresAt = new Date(Date.now() + FIGHT_INTRO_MS + minutes * 60_000);
      const decision = await tx.lunchDecision.create({
        data: {
          groupId,
          decisionDate: new Date(),
          modeUsed: 'we_fight',
          constraintsUsed: {
            ...(filters ?? {}),
            expiresAt: expiresAt.toISOString(),
          },
          createdBy: userId,
          decisionOptions: {
            create: fighters.map((restaurant) => ({ restaurantId: restaurant.id })),
          },
        },
        select: { id: true },
      });
      return { decision, expiresAt };
    });

    if (!started.decision) {
      return NextResponse.json(getVoteStartResponse(started.live));
    }

    const { decision, expiresAt } = started;
    finishVoteOnTime(decision.id, expiresAt);

    // Sent after the reply, so slow mail never holds up the fight.
    after(async () => {
      try {
        const members = await prisma.groupMember.findMany({
          where: { groupId, userId: { not: userId } },
          select: { user: { select: { email: true, displayName: true } } },
        });
        const voteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/group/${groupId}/vote/${decision.id}`;
        const results = await Promise.allSettled(
          members.map(({ user }) =>
            sendEmail({
              to: user.email,
              subject: `Vote now in ${group.name} 🗳️`,
              html: `<p>Hi ${escapeHtml(user.displayName)},</p><p>A new lunch vote is live in <strong>${escapeHtml(group.name)}</strong>. Voting closes in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.</p><p><a href="${voteUrl}">Vote now</a></p>`,
            })
          )
        );
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed > 0) {
          logger.warn({ decisionId: decision.id, failed }, 'vote-start email fan-out partial failure');
        }
      } catch (error) {
        reportError(error, { route: 'vote/start', step: 'email' });
      }
    });

    void trackEvent(userId, 'vote_start', {
      groupId,
      decisionId: decision.id,
      optionCount: fighters.length,
      minutes,
    });

    return NextResponse.json({
      success: true,
      decisionId: decision.id,
      expiresAt: expiresAt.toISOString(),
      reused: false,
    });
  } catch (error) {
    reportError(error, { route: 'vote/start' });
    return NextResponse.json(
      { error: 'Failed to start vote' },
      { status: 500 }
    );
  }
}
