import { prisma } from '@/lib/prisma';
import { openGroupPage } from '@/lib/group-page';
import { redirect } from 'next/navigation';
import SettingsPage from '@/components/SettingsPage';
import { memberUserSelect } from '@/lib/response-shapes';

export default async function Settings({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  const { userId } = await openGroupPage(groupId);

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        include: {
          user: { select: memberUserSelect },
        },
        orderBy: {
          joinedAt: 'asc',
        },
      },
    },
  });

  if (!group) {
    redirect('/');
  }

  const isAdmin = group.createdBy === userId;

  return (
    <SettingsPage
      group={group}
      isAdmin={isAdmin}
      currentUserId={userId}
    />
  );
}
