'use client';

import '@/components/arena/arena.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Shutter from '@/components/arena/Shutter';
import { useT } from '@/components/LocaleProvider';
import { FIGHT_ENTER_EVENT, FIGHT_PULL_EVENT, type LiveFight, fightPath } from '@/lib/fight-events';
import { enableSound, playSound, preloadSounds } from '@/lib/sound';

/** Pages where a signed-in member can be pulled into a fight. */
const WATCHED = /^\/(group|groups|favorites|settings|solo)(\/|$)/;
const CHECK_MS = 2_500;
/** Nothing to pull into while already at a live fight, or in a background tab. */
const RELAXED_CHECK_MS = 10_000;
const SHUTTER_MS = 520;
const GIVE_UP_MS = 8_000;
/** How long a result stays on screen before another group's fight may take over. */
const RESULT_MS = 20_000;

/**
 * Runs on every page: when a fight starts in one of my groups, brings me to it, and
 * brings me back if I wander off while it is live.
 */
export default function FightWatcher() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const watching = WATCHED.test(pathname);
  const [pull, setPull] = useState<{ fight: LiveFight; opening: boolean } | null>(null);
  const [others, setOthers] = useState<LiveFight[]>([]);
  const path = useRef(pathname);
  path.current = pathname;
  const pulling = useRef(false);
  const lastFight = useRef({ path: '', at: 0 });

  const enter = useCallback(
    (fight: LiveFight) => {
      if (pulling.current || path.current === fightPath(fight)) return;
      pulling.current = true;
      setPull({ fight, opening: false });
      void playSound('shutter');
      window.dispatchEvent(new Event(FIGHT_PULL_EVENT));
      // `replace`, so Back does not lead to a page that sends them straight here again.
      window.setTimeout(() => router.replace(fightPath(fight)), SHUTTER_MS);
    },
    [router],
  );

  useEffect(() => (watching ? enableSound() : undefined), [watching]);

  // Someone tapped Start on this very device.
  useEffect(() => {
    const onEnter = (event: Event) => enter((event as CustomEvent<LiveFight>).detail);
    window.addEventListener(FIGHT_ENTER_EVENT, onEnter);
    return () => window.removeEventListener(FIGHT_ENTER_EVENT, onEnter);
  }, [enter]);

  // Someone else started one.
  useEffect(() => {
    if (!watching) return;
    let stopped = false;
    let timer = 0;
    let asking = false;

    const check = async () => {
      if (asking || stopped) return;
      asking = true;
      window.clearTimeout(timer);
      let wait = CHECK_MS;
      try {
        const res = await fetch(`/api/vote/active${document.hidden ? '?away=1' : ''}`, { cache: 'no-store' });
        const data: { signedIn?: boolean; fights?: LiveFight[] } = await res.json();
        if (stopped) return;
        if (res.ok && data.fights) {
          const { fights } = data;
          const atFight = fights.find((fight) => fightPath(fight) === path.current);
          if (atFight) lastFight.current = { path: path.current, at: Date.now() };
          const seeingResult =
            lastFight.current.path === path.current && Date.now() - lastFight.current.at < RESULT_MS;
          setOthers(seeingResult ? fights.filter((fight) => fight !== atFight) : []);

          if (fights.length > 0) preloadSounds(['shutter', 'drop', 'beep', 'fight'], true);
          const inThisGroup = fights.find((fight) => path.current.startsWith(`/group/${fight.groupId}`));
          const next = inThisGroup ?? (seeingResult ? undefined : fights[0]);
          if (!atFight && next) enter(next);
          if (atFight || document.hidden) wait = RELAXED_CHECK_MS;
          if (!data.signedIn) wait = 0; // nobody to pull in; look again on the next page
        }
      } catch {
        /* offline for a moment */
      } finally {
        asking = false;
        if (!stopped && wait) timer = window.setTimeout(check, wait);
      }
    };

    void check();
    const onReturn = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    window.addEventListener('pageshow', onReturn);
    window.addEventListener('online', onReturn);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('pageshow', onReturn);
      window.removeEventListener('online', onReturn);
    };
  }, [watching, pathname, enter]);

  // Roll the shutter up once the fight is on screen, or if it never gets there.
  const target = pull && !pull.opening ? fightPath(pull.fight) : null;
  const arrived = target !== null && pathname === target;
  useEffect(() => {
    if (!target) return;
    const timer = window.setTimeout(
      () => setPull((current) => current && { ...current, opening: true }),
      arrived ? 350 : GIVE_UP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [target, arrived]);
  useEffect(() => {
    if (!pull?.opening) return;
    const timer = window.setTimeout(() => {
      pulling.current = false;
      setPull(null);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [pull?.opening]);

  return (
    <>
      {others.length > 0 && !pull && (
        <button type="button" className="fx-other-fight" onClick={() => enter(others[0])}>
          ⚔️ {t('{group} is fighting too', { group: others[0].groupName })} →
        </button>
      )}
      {pull && (
        <Shutter
          title={t('Fight!')}
          message={
            pull.fight.groupName
              ? t('{name} started a fight in {group}', {
                  name: pull.fight.startedBy.displayName,
                  group: pull.fight.groupName,
                })
              : t('Calling everyone in...')
          }
          opening={pull.opening}
        />
      )}
    </>
  );
}
