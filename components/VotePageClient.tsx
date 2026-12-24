'use client';

import '@/components/arena/arena.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useT } from '@/components/LocaleProvider';
import { ToastContainer, useToast } from '@/components/Toast';
import { EmojiBar, EmojiSky, type FlyingEmoji } from '@/components/arena/Emoji';
import ExitButton from '@/components/arena/ExitButton';
import Lobby from '@/components/arena/Lobby';
import Podium from '@/components/arena/Podium';
import Scoreboard, { type Person } from '@/components/arena/Scoreboard';
import SoundButtons from '@/components/arena/SoundButtons';
import Stage from '@/components/arena/Stage';
import Stall, { type Shop } from '@/components/arena/Stall';
import { STALL_COLOURS, castFighters, timeOfDay, type TimeOfDay } from '@/components/arena/cast';
import { fireConfetti } from '@/lib/confetti';
import type { FightEmoji } from '@/lib/fight-emoji';
import { rejoinFight } from '@/lib/fight-exit';
import type { FightRecord } from '@/lib/fight-record';
import { tagsFromJson } from '@/lib/restaurant-meta';
import { playSound, preloadSounds, setMusicSpeed, startMusic, stopMusic, stopSound } from '@/lib/sound';

interface DecisionOption {
  id: string;
  restaurantId: string;
  restaurant: Shop;
  votes: { id: string; vote: string; user: Person }[];
}

interface FightData {
  decision: { decisionOptions: DecisionOption[]; group: { name: string } | null };
  expiresAt: string;
  isExpired: boolean;
  isFinished: boolean;
  serverNow: string;
  startedAt: string;
  opensAt: string;
  startedBy: Person;
  members: Person[];
  shopCount: number;
  live: { here: string[]; reactions: { id: number; userId: string; emoji: string }[] };
  winner: Shop | null;
  tiedRestaurantIds: string[];
  canFinalize: boolean;
}

interface VotePageClientProps {
  groupId: string;
  userId: string;
  filters: Record<string, unknown>;
  /** Set on the start page, when no fight is running. */
  lobby?: { shopCount: number; members: Person[]; time: TimeOfDay };
  initialDecisionId?: string;
  record?: FightRecord;
}

const POLL_MS = 1_500;
const DROP_GAP_MS = 320; // keep in step with [data-entrance='slow'] in arena.css
const TIE_STEPS_MS = [90, 90, 100, 110, 120, 140, 160, 190, 230, 280, 340, 420];
const NO_RECORD: FightRecord = { wins: {}, championId: null };

export default function VotePageClient(props: VotePageClientProps) {
  if (props.initialDecisionId) {
    return <Fight {...props} decisionId={props.initialDecisionId} record={props.record ?? NO_RECORD} />;
  }
  return <Lobby {...props} {...(props.lobby ?? { shopCount: 0, members: [], time: 'night' })} />;
}

function Fight({
  groupId,
  userId,
  decisionId,
  record,
}: {
  groupId: string;
  userId: string;
  decisionId: string;
  record: FightRecord;
}) {
  const t = useT();
  const { toasts, toast, dismiss } = useToast();
  const [data, setData] = useState<FightData | null>(null);
  const [problem, setProblem] = useState<'gone' | 'offline' | null>(null);
  const [now, setNow] = useState(0);
  const [finale, setFinale] = useState<'tie' | 'ko' | 'podium' | null>(null);
  const [spotlight, setSpotlight] = useState<string | null>(null);
  const [pendingPick, setPendingPick] = useState<string | null>(null);
  const [hits, setHits] = useState<Record<string, number>>({});
  const [flying, setFlying] = useState<FlyingEmoji[]>([]);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [voteUrl, setVoteUrl] = useState('');

  useEffect(() => {
    setVoteUrl(`${window.location.origin}/group/${groupId}/vote/${decisionId}`);
  }, [decisionId, groupId]);

  // However they came, someone who opens the fight again is back in it.
  useEffect(() => rejoinFight(decisionId), [decisionId]);

  // ---------------------------------------------------------------- live data

  const clock = useRef({ ahead: 0, trip: Infinity });
  const requests = useRef({ sent: 0, shown: 0, failed: 0 });

  const refresh = useCallback(async () => {
    const turn = (requests.current.sent += 1);
    const url = `/api/vote/${decisionId}`;
    try {
      const sentAt = Date.now();
      let res = await fetch(url, { cache: 'no-store' });
      if ([401, 403, 404].includes(res.status)) return setProblem('gone');
      if (!res.ok) throw new Error(String(res.status));
      let next: FightData = await res.json();

      // Everyone counts down on the server's clock, whatever their phone says.
      const trip = Date.now() - sentAt;
      const ahead = Date.parse(next.serverNow) - (sentAt + trip / 2);
      if (trip < clock.current.trip || Math.abs(ahead - clock.current.ahead) > trip) {
        clock.current = { ahead, trip };
      }

      if (next.isExpired && !next.isFinished) {
        await fetch(`/api/vote/${decisionId}/resolve`, { method: 'POST' });
        res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        next = await res.json();
      }

      requests.current.failed = 0;
      setProblem(null);
      if (turn < requests.current.shown) return; // a newer answer is already on screen
      requests.current.shown = turn;
      setNow(Date.now() + clock.current.ahead);
      setData(next);
    } catch {
      requests.current.failed += 1;
      if (requests.current.failed >= 3) setProblem('offline');
    }
  }, [decisionId]);

  const finished = data?.isFinished ?? false;
  const loaded = data !== null;

  useEffect(() => {
    void refresh();
    if (finished) return;
    const poll = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_MS);
    const tick = window.setInterval(() => setNow(Date.now() + clock.current.ahead), 200);
    const onReturn = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('online', onReturn);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('online', onReturn);
    };
  }, [refresh, finished]);

  // ---------------------------------------------------------------- the line-up

  const options = useMemo(() => data?.decision.decisionOptions ?? [], [data]);
  const optionIds = options.map((option) => option.id).join();
  const cast = useMemo(
    () =>
      castFighters(
        options.map(({ restaurant }) => ({
          id: restaurant.id,
          name: restaurant.name,
          tags: tagsFromJson(restaurant.cuisineTags),
        })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the line-up never changes during a fight
    [optionIds],
  );

  const savedPick = options.find((option) =>
    option.votes.some((vote) => vote.user.id === userId && vote.vote === 'yes'),
  )?.id;
  const myPick = finished ? savedPick : (pendingPick ?? savedPick);
  const getVoteCount = (option: DecisionOption) =>
    option.votes.filter((vote) => vote.vote === 'yes' && vote.user.id !== userId).length +
    (option.id === myPick ? 1 : 0);
  const totalVotes = options.reduce((sum, option) => sum + getVoteCount(option), 0);
  const maxVotes = Math.max(0, ...options.map(getVoteCount));
  const topOptions = options.filter((option) => getVoteCount(option) === maxVotes);
  const leader = totalVotes > 0 && topOptions.length === 1 ? topOptions[0] : null;

  const votedIds = new Set(
    options.flatMap((option) => option.votes.filter((vote) => vote.vote === 'yes').map((vote) => vote.user.id)),
  );
  if (myPick) votedIds.add(userId);
  const members = data?.members ?? [];
  const everyoneVoted = members.length > 1 && members.every((member) => votedIds.has(member.id));

  // Someone else's vote landing: a pop and a hit on that stall.
  const seenVotes = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    if (!data) return;
    const counts = Object.fromEntries(
      data.decision.decisionOptions.map((option) => [
        option.id,
        option.votes.filter((vote) => vote.vote === 'yes' && vote.user.id !== userId).length,
      ]),
    );
    const before = seenVotes.current;
    seenVotes.current = counts;
    if (!before || data.isFinished) return;
    const landed = Object.keys(counts).filter((id) => counts[id] > (before[id] ?? 0));
    if (landed.length === 0) return;
    void playSound('pop');
    setHits((current) => {
      const next = { ...current };
      landed.forEach((id) => (next[id] = (next[id] ?? 0) + 1));
      return next;
    });
  }, [data, userId]);

  // ---------------------------------------------------------------- countdown

  const opensAt = data ? Date.parse(data.opensAt) : 0;
  const expiresAt = data ? Date.parse(data.expiresAt) : 0;
  const untilOpen = opensAt - now;
  const isOpen = loaded && !finished && untilOpen <= 0 && now < expiresAt;
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - Math.max(now, opensAt)) / 1000));
  const beat =
    !loaded || finished || untilOpen <= -1_100
      ? null
      : untilOpen > 3_000
        ? 'enter'
        : untilOpen > 0
          ? String(Math.ceil(untilOpen / 1000))
          : 'fight';

  useEffect(() => preloadSounds(['drop', 'beep', 'fight', 'vote', 'pop', 'tick', 'ko', 'winner'], true), []);

  // Stalls drop in one by one at the start of a fight, but not for someone who joins later.
  const entrance = useRef<'slow' | 'quick' | undefined>(undefined);
  if (loaded) entrance.current ??= beat === 'enter' ? 'slow' : 'quick';

  const fighterCount = options.length;
  useEffect(() => {
    if (beat === 'fight') void playSound('fight');
    else if (beat && beat !== 'enter') void playSound('beep');
    else if (beat === 'enter') {
      const timers = Array.from({ length: fighterCount }, (_, i) =>
        window.setTimeout(() => void playSound('drop', { speed: 1 + i * 0.05 }), 400 + i * DROP_GAP_MS),
      );
      return () => timers.forEach((timer) => window.clearTimeout(timer));
    }
  }, [beat, fighterCount]);

  useEffect(() => {
    if (isOpen) void startMusic();
    else stopMusic(0.25);
  }, [isOpen]);
  useEffect(
    () => () => {
      stopMusic();
      stopSound('winner');
    },
    [],
  );

  const lastSeconds = isOpen && secondsLeft <= 10 ? secondsLeft : 0;
  const pace = !isOpen || secondsLeft > 30 ? 1 : secondsLeft > 10 ? 1.08 : 1.16;
  useEffect(() => setMusicSpeed(pace), [pace]);
  useEffect(() => {
    if (lastSeconds) void playSound('tick', { speed: lastSeconds <= 3 ? 1.4 : 1 });
  }, [lastSeconds]);

  // Phones would otherwise go dark in the middle of the countdown.
  const live = loaded && !finished;
  useEffect(() => {
    if (!live || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const hold = () => {
      if (document.hidden) return;
      navigator.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (over) void sentinel.release();
          else lock = sentinel;
        })
        .catch(() => undefined);
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release().catch(() => undefined);
    };
  }, [live]);

  // ---------------------------------------------------------------- the finish

  const sawItLive = useRef(false);
  if (live) sawItLive.current = true;
  const winnerId = data?.winner?.id;
  const tiedIds = data?.tiedRestaurantIds ?? [];
  const tiedKey = tiedIds.join();

  useEffect(() => {
    if (!finished) return;
    if (!sawItLive.current || !winnerId) return setFinale('podium');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    let at = 0;
    const tied = tiedKey.split(',').filter(Boolean);
    if (tied.length > 1) {
      setFinale('tie');
      at = 900;
      const last = TIE_STEPS_MS.length - 1;
      const winnerAt = tied.indexOf(winnerId);
      TIE_STEPS_MS.forEach((wait, step) => {
        // Counted back from the end, so the light always stops on the winner.
        const index = (((winnerAt - (last - step)) % tied.length) + tied.length) % tied.length;
        later(at, () => {
          setSpotlight(tied[index]);
          void playSound('tick', { speed: 1 + step * 0.03 });
        });
        at += wait;
      });
      at += 350;
    }
    later(at, () => {
      setFinale('ko');
      setSpotlight(null);
      void playSound('ko');
      try {
        navigator.vibrate?.([80, 40, 160]);
      } catch {
        /* not supported */
      }
    });
    later(at + 1_900, () => {
      setFinale('podium');
      window.scrollTo({ top: 0 });
      void playSound('winner', { volume: 0.6 });
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) fireConfetti();
    });
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [finished, winnerId, tiedKey]);

  // ---------------------------------------------------------------- voting

  const voting = useRef<{ wanted: string | null; busy: boolean }>({ wanted: null, busy: false });
  const handleVote = async (optionId: string) => {
    if (!isOpen || optionId === myPick) return;
    void playSound('vote');
    try {
      navigator.vibrate?.(35);
    } catch {
      /* not supported */
    }
    setHits((current) => ({ ...current, [optionId]: (current[optionId] ?? 0) + 1 }));
    setPendingPick(optionId);
    voting.current.wanted = optionId;
    if (voting.current.busy) return; // the loop below sends the newest choice next

    voting.current.busy = true;
    let sent: string | null = null;
    let refused = '';
    while (voting.current.wanted !== sent) {
      sent = voting.current.wanted;
      try {
        const res = await fetch(`/api/vote/${decisionId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ optionId: sent, vote: 'yes' }),
        });
        refused = res.ok ? '' : ((await res.json().catch(() => null))?.error ?? 'Failed to vote');
      } catch {
        refused = 'Failed to vote';
      }
    }
    voting.current.busy = false;
    await refresh();
    if (voting.current.wanted === sent) setPendingPick(null);
    if (refused) toast(t(refused), 'error');
  };

  // Finalise button: skip the countdown and pick the result now.
  const finalizeVote = async () => {
    setFinalizing(true);
    try {
      const res = await fetch(`/api/vote/${decisionId}/finalize`, { method: 'POST' });
      const body = await res.json();
      if (!res.ok) toast(body.error ? t(body.error) : t('Could not finalise vote'), 'error');
      else await refresh();
    } catch {
      toast(t('Could not finalise vote'), 'error');
    } finally {
      setFinalizing(false);
      setConfirmFinalize(false);
    }
  };

  // ---------------------------------------------------------------- emoji

  const addEmoji = useCallback((key: string, emoji: string, from: string) => {
    setFlying((current) => [...current.slice(-24), { key, emoji, from, x: 8 + Math.random() * 80 }]);
    window.setTimeout(() => setFlying((current) => current.filter((item) => item.key !== key)), 2_800);
  }, []);
  const lastEmoji = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    const { reactions } = data.live;
    const newest = Math.max(lastEmoji.current ?? 0, ...reactions.map((reaction) => reaction.id));
    // Whatever was thrown before I came in is old news.
    if (lastEmoji.current !== null) {
      reactions
        .filter((reaction) => reaction.id > lastEmoji.current! && reaction.userId !== userId)
        .forEach((reaction) => {
          const from = data.members.find((member) => member.id === reaction.userId)?.displayName ?? '';
          addEmoji(String(reaction.id), reaction.emoji, from);
        });
    }
    lastEmoji.current = newest;
  }, [data, userId, addEmoji]);

  const throwEmoji = (emoji: FightEmoji) => {
    addEmoji(`me-${Date.now()}-${Math.random()}`, emoji, t('You'));
    void playSound('pop', { volume: 0.6, speed: 1.3 });
    void fetch(`/api/vote/${decisionId}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    }).catch(() => undefined);
  };

  // ---------------------------------------------------------------- screen

  if (problem === 'gone') {
    return (
      <main className="fx-arena">
        <Stage time="night" />
        <div className="fx-wait">
          <p>{t('This fight is no longer available.')}</p>
          <Link href="/groups" className="fx-button">
            {t('Back to groups')}
          </Link>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="fx-arena">
        <Stage time="night" />
        <header className="fx-top">
          <ExitButton groupId={groupId} decisionId={decisionId} />
        </header>
        <div className="fx-wait" role="status">
          <p>{problem === 'offline' ? t('No connection. Trying again...') : t('Entering the arena...')}</p>
        </div>
      </main>
    );
  }

  const time = timeOfDay(new Date(data.startedAt));
  const round = Object.values(record.wins).reduce((sum, wins) => sum + wins, 0) + 1;
  const nameOf = (id: string) => options.find((option) => option.restaurantId === id)?.restaurant.name ?? '';
  const shout =
    finale === 'ko'
      ? 'K.O.!'
      : beat === 'enter'
        ? t('Round {count}', { count: round })
        : beat === 'fight'
          ? t('Fight!')
          : (beat ?? (lastSeconds ? String(lastSeconds) : ''));

  return (
    <main className="fx-arena" data-finale={finale ?? undefined}>
      <Stage time={time} />
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
      <h1 className="sr-only">
        {t('We Fight')}: {data.decision.group?.name}
      </h1>

      <header className="fx-top">
        {finale !== 'podium' && <ExitButton groupId={groupId} decisionId={decisionId} />}
        <span className="fx-chip fx-group">
          {!finished && <i className="fx-live-dot" />}
          <span>{data.decision.group?.name}</span>
        </span>
        <SoundButtons />
      </header>

      {finale === 'podium' ? (
        <Podium
          winner={data.winner}
          sprite={cast[winnerId ?? ''] ?? 'nasi'}
          scores={options
            .map((option) => ({
              id: option.restaurantId,
              name: option.restaurant.name,
              votes: getVoteCount(option),
            }))
            .sort((a, b) => b.votes - a.votes)}
          tiedNames={tiedIds.map(nameOf).filter(Boolean)}
          totalVotes={totalVotes}
          shopCount={data.shopCount}
          groupId={groupId}
          t={t}
        />
      ) : (
        <>
          <Scoreboard
            secondsLeft={finished ? 0 : secondsLeft}
            label={
              problem === 'offline'
                ? t('No connection. Trying again...')
                : finished
                  ? t('Time is up')
                  : untilOpen > 0
                    ? t('Get ready')
                    : isOpen
                      ? t('Time left')
                      : t('Counting the votes...')
            }
            members={members}
            votedIds={votedIds}
            hereIds={new Set([...data.live.here, userId])}
            t={t}
          />

          {finale === 'tie' && (
            <div className="fx-sudden">
              <strong className="fx-title">{t('Sudden death!')}</strong>
            </div>
          )}
          {everyoneVoted && data.canFinalize && !finished ? (
            <button
              type="button"
              className="fx-button fx-show-result"
              data-ready=""
              disabled={finalizing}
              onClick={finalizeVote}
            >
              🏁 {t('Everyone has voted. Show the result!')}
            </button>
          ) : (
            <p className="fx-prompt" data-hidden={finished ? '' : undefined}>
              {everyoneVoted
                ? t('Everyone has voted! {name} can end it now.', { name: data.startedBy.displayName })
                : myPick
                  ? t('Tap another stall to switch.')
                  : t('Tap the stall you want to eat at')}
            </p>
          )}

          <div className="fx-stalls" data-count={options.length} data-entrance={entrance.current}>
            {options.map((option, index) => {
              const id = option.restaurantId;
              const votes = getVoteCount(option);
              return (
                <Stall
                  key={option.id}
                  shop={option.restaurant}
                  sprite={cast[id]}
                  colour={STALL_COLOURS[index % STALL_COLOURS.length]}
                  index={index}
                  votes={votes}
                  share={totalVotes ? votes / totalVotes : 0}
                  isMine={option.id === myPick}
                  isLeading={leader?.id === option.id}
                  isChampion={record.championId === id}
                  wins={record.wins[id] ?? 0}
                  hits={hits[option.id] ?? 0}
                  open={isOpen}
                  wide={options.length % 2 === 1 && index === options.length - 1}
                  mood={
                    finale === 'ko'
                      ? id === winnerId
                        ? 'win'
                        : 'lose'
                      : finale === 'tie'
                        ? id === spotlight
                          ? 'spotlight'
                          : 'dim'
                        : undefined
                  }
                  onPick={() => void handleVote(option.id)}
                  t={t}
                />
              );
            })}
          </div>

          {!finished && (
            <div className="fx-corner">
              {data.canFinalize ? (
                confirmFinalize ? (
                  <div className="fx-confirm" role="group" aria-label={t('End voting now and show the result?')}>
                    <p>{t('End voting now and show the result?')}</p>
                    <button type="button" className="fx-button fx-quiet" onClick={() => setConfirmFinalize(false)}>
                      {t('Keep voting')}
                    </button>
                    <button type="button" className="fx-button" disabled={finalizing} onClick={finalizeVote}>
                      {finalizing ? t('Finalising...') : t('Finalise now')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="fx-button"
                    disabled={!isOpen}
                    onClick={() => setConfirmFinalize(true)}
                  >
                    🏁 {t('Finalise result now')}
                  </button>
                )
              ) : (
                <p className="fx-hint">
                  {t('{name} or the group owner can end it early.', { name: data.startedBy.displayName })}
                </p>
              )}

              <details className="fx-invite">
                <summary>{t('Someone missing? Send them the link')}</summary>
                <div>
                  <input type="text" value={voteUrl} readOnly aria-label={t('Vote link')} />
                  <button
                    type="button"
                    className="fx-button fx-quiet"
                    onClick={() => {
                      navigator.clipboard
                        .writeText(voteUrl)
                        .then(() => toast(t('Link copied'), 'success', 2500))
                        .catch(() => undefined);
                    }}
                  >
                    {t('Copy')}
                  </button>
                  <a
                    className="fx-button fx-whatsapp"
                    href={`https://wa.me/?text=${encodeURIComponent(`⚔️ ${t('Vote now! Where shall we makan?')} ${voteUrl}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                </div>
              </details>
            </div>
          )}
        </>
      )}

      {/* House lights go down for the countdown and come up on FIGHT! */}
      <div className="fx-dim" data-on={beat && beat !== 'fight' ? '' : undefined} aria-hidden="true" />
      {shout && (
        <div className="fx-shout" data-kind={finale ?? (lastSeconds ? 'last' : beat)} key={shout} aria-hidden="true">
          <span>{shout}</span>
          {beat === 'enter' && (
            <small>{t('{name} started it', { name: data.startedBy.displayName })}</small>
          )}
        </div>
      )}
      <EmojiSky flying={flying} />
      {!finished && <EmojiBar onThrow={throwEmoji} t={t} />}
    </main>
  );
}
