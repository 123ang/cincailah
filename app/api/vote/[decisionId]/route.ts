import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveUserId } from '@/lib/session';
import { trackEvent } from '@/lib/analytics';
import { getDecisionWithMembership } from '@/lib/group-access';
import { reportError } from '@/lib/logger';
import { memberUserSelect, publicVoteUserSelect } from '@/lib/response-shapes';
import { CastVoteSchema, zodError } from '@/lib/schemas';
import {
  FIGHT_INTRO_MS,
  canFinalizeVote,
  getTieBreak,
  getVoteExpiry,
} from '@/lib/vote-resolution';
import { isVoteFinished, lockVote } from '@/lib/vote-finalize';
import { joinFight } from '@/lib/fight-live';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ decisionId: string }> }
) {
  try {
    const userId = await resolveUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { decisionId } = await params;

    const access = await getDecisionWithMembership(decisionId, userId);
    if (access === null) {
      return NextResponse.json({ error: 'Decision not found' }, { status: 404 });
    }
    if (access === false) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const decision = await prisma.lunchDecision.findUnique({
      where: { id: decisionId },
      include: {
        decisionOptions: {
          orderBy: { id: 'asc' },
          include: {
            restaurant: true,
            votes: {
              include: {
                user: { select: publicVoteUserSelect },
              },
            },
          },
        },
        group: true,
        creator: { select: memberUserSelect },
      },
    });

    if (!decision) {
      return NextResponse.json({ error: 'Decision not found' }, { status: 404 });
    }

    // Check if expired
    const expiresAt = getVoteExpiry(decision.constraintsUsed);
    const isExpired = expiresAt ? new Date() > expiresAt : false;
    const winner = decision.chosenRestaurantId
      ? decision.decisionOptions.find(
          (option) => option.restaurantId === decision.chosenRestaurantId,
        )?.restaurant ?? null
      : null;

    const [members, shopCount] = await Promise.all([
      prisma.groupMember.findMany({
        where: { group: { lunchDecisions: { some: { id: decisionId } } } },
        orderBy: { joinedAt: 'asc' },
        select: { user: { select: memberUserSelect } },
      }),
      prisma.restaurant.count({
        where: { isActive: true, group: { lunchDecisions: { some: { id: decisionId } } } },
      }),
    ]);
    const { creator, ...vote } = decision;

    return NextResponse.json({
      decision: vote,
      expiresAt: expiresAt?.toISOString(),
      isExpired,
      isFinished: isVoteFinished(decision),
      // Phones' clocks disagree, so pages count down against the server's.
      serverNow: new Date().toISOString(),
      startedAt: decision.createdAt.toISOString(),
      opensAt: new Date(decision.createdAt.getTime() + FIGHT_INTRO_MS).toISOString(),
      startedBy: creator,
      members: members.map((member) => member.user),
      shopCount,
      live: joinFight(decisionId, userId),
      winner,
      tiedRestaurantIds: getTieBreak(decision.constraintsUsed),
      canFinalize: canFinalizeVote({
        userId,
        decisionCreatorId: decision.createdBy,
        groupOwnerId: decision.group?.createdBy,
      }),
    });
  } catch (error) {
    reportError(error, { route: 'vote/get' });
    return NextResponse.json(
      { error: 'Failed to get vote' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ decisionId: string }> }
) {
  try {
    const userId = await resolveUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { decisionId } = await params;

    const access = await getDecisionWithMembership(decisionId, userId);
    if (access === null) {
      return NextResponse.json({ error: 'Decision not found' }, { status: 404 });
    }
    if (access === false) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = CastVoteSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(zodError(parsed.error), { status: 400 });
    }
    const { optionId, vote } = parsed.data;

    // One ballot each, however fast someone taps, and none after the count.
    const problem = await prisma.$transaction(async (tx) => {
      await lockVote(tx, decisionId);
      const decision = await tx.lunchDecision.findUnique({
        where: { id: decisionId },
        select: {
          chosenRestaurantId: true,
          constraintsUsed: true,
          decisionOptions: { where: { id: optionId }, select: { id: true } },
        },
      });
      if (!decision) return { error: 'Decision not found', status: 404 };

      const expiresAt = getVoteExpiry(decision.constraintsUsed);
      if (isVoteFinished(decision) || (expiresAt && new Date() > expiresAt)) {
        return { error: 'Voting has ended', status: 400 };
      }
      if (decision.decisionOptions.length === 0) {
        return { error: 'Invalid option for this decision', status: 400 };
      }

      await tx.vote.deleteMany({ where: { userId, decisionOption: { decisionId } } });
      await tx.vote.create({ data: { decisionOptionId: optionId, userId, vote } });
      return null;
    });
    if (problem) {
      return NextResponse.json({ error: problem.error }, { status: problem.status });
    }

    void trackEvent(userId, 'vote_cast', { decisionId, optionId, vote });

    return NextResponse.json({ success: true });
  } catch (error) {
    reportError(error, { route: 'vote/cast' });
    return NextResponse.json(
      { error: 'Failed to vote' },
      { status: 500 }
    );
  }
}
