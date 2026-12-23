'use client';

import { FIGHT_EMOJI, type FightEmoji } from '@/lib/fight-emoji';
import type { useT } from '@/components/LocaleProvider';

export type FlyingEmoji = { key: string; emoji: string; from: string; x: number };

export function EmojiSky({ flying }: { flying: FlyingEmoji[] }) {
  return (
    <div className="fx-sky-emoji" aria-hidden="true">
      {flying.map(({ key, emoji, from, x }) => (
        <span key={key} style={{ left: `${x}%` }}>
          <b>{emoji}</b>
          <i>{from}</i>
        </span>
      ))}
    </div>
  );
}

export function EmojiBar({
  onThrow,
  t,
}: {
  onThrow: (emoji: FightEmoji) => void;
  t: ReturnType<typeof useT>;
}) {
  return (
    <div className="fx-emoji-bar" role="group" aria-label={t('Send a reaction')}>
      {FIGHT_EMOJI.map((emoji) => (
        <button key={emoji} type="button" onClick={() => onThrow(emoji)} aria-label={emoji}>
          {emoji}
        </button>
      ))}
    </div>
  );
}
