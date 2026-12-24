'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/components/LocaleProvider';
import type { LiveFight } from '@/lib/fight-events';

export type FightOffer = {
  fight: LiveFight;
  /** `other`: another group is fighting. `left`: I tapped Exit. `over`: the one I left has its result. */
  kind: 'other' | 'left' | 'over';
  /** `left`: when voting closes. `over`: when to stop showing it. By this device's clock. */
  until: number;
};

/** The way back into a fight, floating above the bottom bar. */
export default function FightPill({ offer, onTap }: { offer: FightOffer; onTap: () => void }) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.ceil((offer.until - now) / 1000));
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <button type="button" className="fx-other-fight" data-kind={offer.kind} onClick={onTap}>
      {offer.kind === 'other' && <>⚔️ {t('{group} is fighting too', { group: offer.fight.groupName })} →</>}
      {offer.kind === 'left' && (
        <>
          <span className="fx-pill-time">{time}</span> {t('Back to the fight')} →
        </>
      )}
      {offer.kind === 'over' && <>🏆 {t('The fight is over. See who won')} →</>}
    </button>
  );
}
