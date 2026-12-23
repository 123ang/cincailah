import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import VotePageClient from '@/components/VotePageClient';
import { getFightRecord } from '@/lib/fight-record';
import { isUuid, openGroupPage } from '@/lib/group-page';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = { title: 'We Fight' };

export default async function ExistingVotePage({
  params,
}: {
  params: Promise<{ groupId: string; decisionId: string }>;
}) {
  const { groupId, decisionId } = await params;
  const { userId } = await openGroupPage(groupId, decisionId);

  const fight = isUuid(decisionId)
    ? await prisma.lunchDecision.findFirst({
        where: { id: decisionId, groupId, modeUsed: 'we_fight' },
        select: { createdAt: true },
      })
    : null;
  if (!fight) redirect(`/group/${groupId}/vote`);

  return (
    <VotePageClient
      key={decisionId}
      groupId={groupId}
      userId={userId}
      filters={{}}
      initialDecisionId={decisionId}
      record={await getFightRecord(groupId, fight.createdAt)}
    />
  );
}
