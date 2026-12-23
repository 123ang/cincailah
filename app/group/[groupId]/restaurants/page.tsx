import { prisma } from '@/lib/prisma';
import { openGroupPage } from '@/lib/group-page';
import RestaurantsPage from '@/components/RestaurantsPage';

export default async function Restaurants({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  await openGroupPage(groupId);

  const restaurants = await prisma.restaurant.findMany({
    where: { groupId },
    orderBy: { createdAt: 'desc' },
  });

  return <RestaurantsPage groupId={groupId} restaurants={restaurants} />;
}
