import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import VotePageClient from '@/components/VotePageClient';
import { timeOfDay } from '@/components/arena/cast';
import { getEligibleRestaurants } from '@/lib/decision-service';
import { fightPath } from '@/lib/fight-events';
import { openGroupPage } from '@/lib/group-page';
import { prisma } from '@/lib/prisma';
import { memberUserSelect } from '@/lib/response-shapes';
import { parseFiltersParam } from '@/lib/schemas';

export const metadata: Metadata = { title: 'We Fight' };

export default async function VotePage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ filters?: string }>;
}) {
  const { groupId } = await params;
  const { userId, liveFightId } = await openGroupPage(groupId);
  // One fight at a time, so Vote is also the way back in after Exit.
  if (liveFightId) redirect(fightPath({ groupId, decisionId: liveFightId }));
  const filters = parseFiltersParam((await searchParams).filters);

  const [{ candidates }, members] = await Promise.all([
    getEligibleRestaurants({ groupId, userId, filters, mode: 'we_fight' }),
    prisma.groupMember.findMany({
      where: { groupId },
      orderBy: { joinedAt: 'asc' },
      select: { user: { select: memberUserSelect } },
    }),
  ]);

  return (
    <VotePageClient
      groupId={groupId}
      userId={userId}
      filters={filters}
      lobby={{
        shopCount: candidates.length,
        members: members.map((member) => member.user),
        time: timeOfDay(new Date()),
      }}
    />
  );
}
