'use client';

import { usePathname } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import TopNav from '@/components/TopNav';

/** Group pages get the top and bottom bars; the fight takes the whole screen. */
export default function GroupShell({
  groupId,
  groupName,
  makanCode,
  children,
}: {
  groupId: string;
  groupName: string;
  makanCode: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.startsWith(`/group/${groupId}/vote/`)) return children;

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <TopNav groupName={groupName} makanCode={makanCode} />
      {/* Bottom padding clears the fixed bottom bar (h-16) plus the safe area. */}
      <div className="pt-14 pb-[calc(5rem+env(safe-area-inset-bottom))]">{children}</div>
      <BottomNav groupId={groupId} />
    </div>
  );
}
