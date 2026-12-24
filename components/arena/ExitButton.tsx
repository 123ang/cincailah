'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/LocaleProvider';
import { leaveFight } from '@/lib/fight-exit';

/** Leaves the countdown. A vote already given still counts, and the fight goes on. */
export default function ExitButton({ groupId, decisionId }: { groupId: string; decisionId: string }) {
  const router = useRouter();
  const t = useT();
  const [leaving, startLeaving] = useTransition();

  return (
    <button
      type="button"
      className="fx-chip fx-exit"
      disabled={leaving}
      onClick={() => {
        leaveFight(decisionId); // first, or the group page sends them straight back
        startLeaving(() => router.push(`/group/${groupId}`));
      }}
    >
      <svg className="fx-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4" />
      </svg>
      {t('Exit')}
    </button>
  );
}
