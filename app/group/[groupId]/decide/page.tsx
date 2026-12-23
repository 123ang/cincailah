import { openGroupPage } from '@/lib/group-page';
import { parseFiltersParam } from '@/lib/schemas';
import RouletteSpinner from '@/components/RouletteSpinner';

export default async function DecidePage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ filters?: string }>;
}) {
  const { groupId } = await params;
  const { userId } = await openGroupPage(groupId);
  const search = await searchParams;

  const filters = parseFiltersParam(search.filters);

  return (
    <RouletteSpinner
      groupId={groupId}
      userId={userId}
      filters={filters}
    />
  );
}
