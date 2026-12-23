import { NextRequest, NextResponse } from 'next/server';
import { resolveUserId } from '@/lib/session';
import { getDecisionWithMembership } from '@/lib/group-access';
import { FightReactionSchema, zodError } from '@/lib/schemas';
import { reportError } from '@/lib/logger';
import { throwEmoji } from '@/lib/fight-live';

/** Throws an emoji into the fight; the others see it on their next refresh. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ decisionId: string }> },
) {
  try {
    const userId = await resolveUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = FightReactionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(zodError(parsed.error), { status: 400 });
    }

    const { decisionId } = await params;
    const access = await getDecisionWithMembership(decisionId, userId);
    if (access === null) {
      return NextResponse.json({ error: 'Decision not found' }, { status: 404 });
    }
    if (access === false) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const reaction = throwEmoji(decisionId, userId, parsed.data.emoji);
    if (!reaction) {
      return NextResponse.json({ error: 'Slow down lah' }, { status: 429 });
    }
    return NextResponse.json({ success: true, id: reaction.id });
  } catch (error) {
    reportError(error, { route: 'vote/react' });
    return NextResponse.json({ error: 'Failed to send reaction' }, { status: 500 });
  }
}
