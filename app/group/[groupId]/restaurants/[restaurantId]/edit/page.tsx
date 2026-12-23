import { notFound } from 'next/navigation';
import { isUuid, openGroupPage } from '@/lib/group-page';
import { prisma } from '@/lib/prisma';
import { ensureRestaurantAccessible } from '@/lib/group-access';
import AddRestaurantForm from '@/components/AddRestaurantForm';
import { getGroupAreas } from '@/lib/restaurant-areas';

export default async function EditRestaurantPage({
  params,
}: {
  params: Promise<{ groupId: string; restaurantId: string }>;
}) {
  const { groupId, restaurantId } = await params;
  const { userId } = await openGroupPage(groupId);

  const access = isUuid(restaurantId) && (await ensureRestaurantAccessible(restaurantId, userId));
  if (!access) {
    notFound();
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant || restaurant.groupId !== groupId) {
    notFound();
  }

  const areaSuggestions = await getGroupAreas(groupId);

  return (
    <AddRestaurantForm groupId={groupId} initialRestaurant={restaurant} areaSuggestions={areaSuggestions} />
  );
}
