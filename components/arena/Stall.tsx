import { PRICE_LEVEL_LABEL, priceLevelFromRange, tagsFromJson } from '@/lib/restaurant-meta';
import type { useT } from '@/components/LocaleProvider';
import type { Sprite } from './cast';

export type Shop = {
  id: string;
  name: string;
  cuisineTags: unknown;
  vibeTags: unknown;
  priceMin: number;
  priceMax: number;
  halal: boolean;
  vegOptions: boolean;
  area?: string | null;
  mapsUrl: string | null;
  photoUrl?: string | null;
};

const HITS = ['PADU!', 'POW!', 'SEDAP!', 'BOOM!', 'NYUM!'];

/** One shop in the line-up. The whole stall is the vote button. */
export default function Stall({
  shop,
  sprite,
  colour,
  index,
  votes,
  share,
  isMine,
  isLeading,
  isChampion,
  wins,
  hits,
  open,
  wide,
  mood,
  onPick,
  t,
}: {
  shop: Shop;
  sprite: Sprite;
  colour: string;
  index: number;
  votes: number;
  /** Part of all votes, 0–1. */
  share: number;
  isMine: boolean;
  isLeading: boolean;
  isChampion: boolean;
  wins: number;
  /** Goes up with every new vote for this shop; each step replays the hit. */
  hits: number;
  open: boolean;
  wide: boolean;
  mood?: 'spotlight' | 'dim' | 'win' | 'lose';
  onPick: () => void;
  t: ReturnType<typeof useT>;
}) {
  const cuisine = tagsFromJson(shop.cuisineTags)[0];
  const facts = [
    cuisine && t(cuisine),
    t(PRICE_LEVEL_LABEL[priceLevelFromRange(shop.priceMin, shop.priceMax)]),
    shop.area,
  ].filter(Boolean);

  return (
    <button
      type="button"
      className={`fx-stall${wide ? ' fx-stall-wide' : ''}`}
      style={{ '--awning': colour, '--i': index } as React.CSSProperties}
      aria-pressed={isMine}
      data-mood={mood}
      disabled={!open}
      onClick={onPick}
    >
      <span className="fx-awning" aria-hidden="true" />
      <span
        className="fx-counter"
        style={shop.photoUrl ? { backgroundImage: `url("${shop.photoUrl.replace(/["\\\s]/g, encodeURIComponent)}")` } : undefined}
        data-photo={shop.photoUrl ? '' : undefined}
      >
        <span key={hits} className={hits > 0 ? 'fx-hop' : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element -- small local stickers, already sized */}
          <img src={`/arena/${sprite}.webp`} alt="" className="fx-food" draggable={false} />
        </span>
        {hits > 0 && (
          <span key={`hit-${hits}`} className="fx-hit" aria-hidden="true">
            {HITS[(hits + index) % HITS.length]}
          </span>
        )}
        {isChampion && <span className="fx-champion">👑 {t('Champion')}</span>}
        {!isChampion && wins > 0 && (
          <span className="fx-wins">{wins === 1 ? t('1 win') : t('{count} wins', { count: wins })}</span>
        )}
      </span>
      <span className="fx-sign">
        <span className="fx-name">{shop.name}</span>
        <span className="fx-facts">
          {facts.join(' · ')}
          {shop.halal ? ` · ${t('Halal')}` : ''}
        </span>
        <span className="fx-power">
          <span className="fx-bar">
            <span style={{ transform: `scaleX(${share})` }} />
          </span>
          <span className="fx-votes">
            <span aria-hidden="true">{votes}</span>
            <span className="sr-only">{votes === 1 ? t('1 vote') : t('{count} votes', { count: votes })}</span>
          </span>
        </span>
      </span>
      {isMine && <span className="fx-mine">✓ {t('My pick')}</span>}
      {!isMine && isLeading && <span className="fx-leading">🔥 {t('Leading')}</span>}
    </button>
  );
}
