import { prisma } from '@/lib/prisma';
import { openGroupPage } from '@/lib/group-page';
import { redirect, unstable_rethrow } from 'next/navigation';
import DecidePage from '@/components/DecidePage';
import { timeOfDay } from '@/components/arena/cast';
import type { Metadata } from 'next';
import { memberUserSelect } from '@/lib/response-shapes';

export const metadata: Metadata = { title: 'Decide' };

export default async function GroupHome({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  const { userId, displayName } = await openGroupPage(groupId);

  try {
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: {
            user: { select: memberUserSelect },
          },
        },
      },
    });

    if (!group) {
      redirect('/login?error=group_not_found');
    }

    const [recentDecisions, activeRestaurantsCount, userPrefs] = await Promise.all([
      prisma.lunchDecision.findMany({
        where: { groupId },
        include: { chosenRestaurant: true },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
      prisma.restaurant.count({ where: { groupId, isActive: true } }),
      prisma.userPreferences.findUnique({ where: { userId } }),
    ]);

    return (
      <DecidePage
        groupId={groupId}
        group={group}
        recentDecisions={recentDecisions}
        activeRestaurantsCount={activeRestaurantsCount}
        currentUserId={userId}
        displayName={displayName}
        userPrefs={userPrefs ?? null}
        fightTime={timeOfDay(new Date())}
      />
    );
  } catch (err) {
    unstable_rethrow(err); // redirects travel as errors
    console.error('Group home error:', err);
    redirect('/login?error=session');
  }
}
