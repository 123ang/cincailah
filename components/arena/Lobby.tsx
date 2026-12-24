'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FIGHT_ENTER_EVENT, type LiveFight } from '@/lib/fight-events';
import { DEFAULT_VOTE_MINUTES, VOTE_MINUTES } from '@/lib/vote-resolution';
import { useT } from '@/components/LocaleProvider';
import Poster from './Poster';
import { Face, type Person } from './Scoreboard';
import type { TimeOfDay } from './cast';

const MINUTES_KEY = 'cincailah:fightMinutes';

/** Where a fight is started. Members' phones follow as soon as it is. */
export default function Lobby({
  groupId,
  userId,
  filters,
  shopCount,
  members,
  time,
}: {
  groupId: string;
  userId: string;
  filters: Record<string, unknown>;
  shopCount: number;
  members: Person[];
  time: TimeOfDay;
}) {
  const t = useT();
  const [minutes, setMinutes] = useState<number>(DEFAULT_VOTE_MINUTES);
  const [online, setOnline] = useState<string[]>([userId]);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(MINUTES_KEY));
      if (VOTE_MINUTES.some((option) => option === saved)) setMinutes(saved);
    } catch {
      /* storage blocked */
    }
  }, []);

  useEffect(() => {
    let stopped = false;
    const look = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/vote/active?group=${groupId}`, { cache: 'no-store' });
        const data = await res.json();
        if (!stopped && Array.isArray(data.online)) setOnline(data.online);
      } catch {
        /* offline for a moment */
      }
    };
    void look();
    const timer = window.setInterval(look, 3000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [groupId]);

  const start = async () => {
    setStarting(true);
    setError('');
    try {
      const res = await fetch('/api/vote/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId, filters, minutes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ? t(data.error) : t('Failed to start vote'));
      const fight: LiveFight = {
        decisionId: data.decisionId,
        groupId,
        groupName: '',
        startedBy: { id: userId, displayName: '' },
        msLeft: 0,
      };
      // FightWatcher takes it from here, the same way it does for everyone else.
      window.dispatchEvent(new CustomEvent(FIGHT_ENTER_EVENT, { detail: fight }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Failed to start vote'));
      setStarting(false);
    }
  };

  const chooseMinutes = (value: number) => {
    setMinutes(value);
    try {
      window.localStorage.setItem(MINUTES_KEY, String(value));
    } catch {
      /* storage blocked */
    }
  };

  const enough = shopCount >= 3;
  const onlineIds = new Set(online);
  const here = members.filter((member) => onlineIds.has(member.id)).length;

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-4">
      <Poster time={time}>
        <h1 className="fx-title">{t('We Fight')}</h1>
      </Poster>

      <section className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-black text-slate dark:text-white">{t('Who is here')}</h2>
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            {t('{here} of {count} have the app open', { here, count: members.length })}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {members.map((member, place) => (
            <Face key={member.id} person={member} place={place} state={onlineIds.has(member.id) ? 'here' : 'away'} />
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {t('Anyone with the app open is pulled into the fight when you start. The rest get an email.')}
        </p>
      </section>

      <fieldset className="mt-5">
        <legend className="text-sm font-black text-slate dark:text-white">{t('Voting time')}</legend>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {VOTE_MINUTES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={minutes === option}
              onClick={() => chooseMinutes(option)}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                minutes === option
                  ? 'bg-slate text-white dark:bg-orange-300 dark:text-slate'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200'
              }`}
            >
              {t('{count} min', { count: option })}
            </button>
          ))}
        </div>
      </fieldset>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {enough ? (
        <button type="button" onClick={start} disabled={starting} className="fx-button fx-start">
          {starting ? t('Starting...') : t('Start the fight')}
        </button>
      ) : (
        <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-bold">
            {t('A fight needs at least 3 shops. You have {count} that match.', { count: shopCount })}
          </p>
          <Link
            href={`/group/${groupId}/restaurants/add`}
            className="mt-3 inline-block rounded-xl bg-sambal px-4 py-2.5 font-bold text-white"
          >
            {t('Add a spot')}
          </Link>
        </div>
      )}

      <ul className="mt-5 space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
        {enough && (
          <li>
            🏪{' '}
            {shopCount > 5
              ? t('5 of your {count} shops are drawn at random.', { count: shopCount })
              : t('All {count} shops are in.', { count: shopCount })}
          </li>
        )}
        <li>👆 {t('One vote each. You can switch until time is up.')}</li>
        <li>🏆 {t('Most votes wins. A tie is broken at random.')}</li>
      </ul>
    </div>
  );
}
