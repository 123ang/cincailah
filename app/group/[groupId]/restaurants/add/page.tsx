import { openGroupPage } from '@/lib/group-page';
import AddRestaurantForm from '@/components/AddRestaurantForm';
import { getGroupAreas } from '@/lib/restaurant-areas';

export default async function AddRestaurant({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  await openGroupPage(groupId);

  const areaSuggestions = await getGroupAreas(groupId);

  return <AddRestaurantForm groupId={groupId} areaSuggestions={areaSuggestions} />;
}
