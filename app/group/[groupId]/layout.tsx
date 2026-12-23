import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { isUuid } from '@/lib/group-page';
import GroupShell from '@/components/GroupShell';
import LocaleProvider from '@/components/LocaleProvider';
import { LOCALE_COOKIE, isLocale } from '@/lib/i18n';

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  const session = await getSession();

  if (!session.isLoggedIn || !session.userId) {
    redirect('/login?redirect=' + encodeURIComponent('/group/' + groupId));
  }

  // Verify user has access to this group
  const membership = isUuid(groupId)
    ? await prisma.groupMember.findFirst({
        where: { groupId, userId: session.userId },
        include: { group: true },
      })
    : null;

  if (!membership) {
    redirect('/groups?error=forbidden');
  }

  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;

  return (
    <LocaleProvider initialLocale={isLocale(cookieLocale) ? cookieLocale : 'en'}>
      <GroupShell
        groupId={groupId}
        groupName={membership.group.name}
        makanCode={membership.group.makanCode}
        isActive={session.activeGroupId === groupId}
      >
        {children}
      </GroupShell>
    </LocaleProvider>
  );
}
