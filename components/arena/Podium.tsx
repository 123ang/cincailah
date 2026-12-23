import Link from 'next/link';
import { PRICE_LEVEL_HINT, PRICE_LEVEL_LABEL, priceLevelFromRange, tagsFromJson } from '@/lib/restaurant-meta';
import type { useT } from '@/components/LocaleProvider';
import type { Sprite } from './cast';
import type { Shop } from './Stall';

function mapsLink(shop: Shop) {
  if (shop.mapsUrl) return shop.mapsUrl;
  const query = [shop.name, shop.area].filter(Boolean).join(' ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** The result: who won, by how much, and where to go from here. */
export default function Podium({
  winner,
  sprite,
  scores,
  tiedNames,
  totalVotes,
  shopCount,
  groupId,
  t,
}: {
  winner: Shop | null;
  sprite: Sprite;
  scores: { id: string; name: string; votes: number }[];
  tiedNames: string[];
  totalVotes: number;
  shopCount: number;
  groupId: string;
  t: ReturnType<typeof useT>;
}) {
  if (!winner) {
    return (
      <section className="fx-podium">
        <div className="fx-result">
          <h2>{t('No result')}</h2>
          <p>{t('The shop that won is no longer in your list.')}</p>
        </div>
        <Links groupId={groupId} t={t} />
      </section>
    );
  }

  const level = priceLevelFromRange(winner.priceMin, winner.priceMax);
  const facts = [
    ...tagsFromJson(winner.cuisineTags).map((tag) => t(tag)),
    `${t(PRICE_LEVEL_LABEL[level])} (${PRICE_LEVEL_HINT[level]})`,
    winner.halal ? t('Halal') : '',
    winner.vegOptions ? t('Veg options') : '',
  ].filter(Boolean);
  const top = Math.max(1, ...scores.map((score) => score.votes));

  return (
    <section className="fx-podium">
      <div className="fx-crowned" aria-hidden="true">
        <span className="fx-rays" />
        <span className="fx-crown">👑</span>
        {/* eslint-disable-next-line @next/next/no-img-element -- small local sticker, already sized */}
        <img src={`/arena/${sprite}.webp`} alt="" />
      </div>

      <div className="fx-result">
        <p className="fx-winner-label">{t('Winner!')}</p>
        <h2>{winner.name}</h2>
        <p>{facts.join(' · ')}</p>
        {winner.area && <p>📍 {winner.area}</p>}
        {totalVotes === 0 ? (
          <p className="fx-note">🎲 {t('Nobody voted, so this one was picked at random. Cincai lah.')}</p>
        ) : tiedNames.length > 1 ? (
          <p className="fx-note">
            🎲{' '}
            {t('{names} had the same number of votes, so one was picked at random.', {
              names: tiedNames.join(', '),
            })}
          </p>
        ) : null}
        <a href={mapsLink(winner)} target="_blank" rel="noopener noreferrer" className="fx-button fx-go">
          {t("Let's Go!")} 📍
        </a>
        <ol className="fx-scores">
          {scores.map((score) => (
            <li key={score.id} data-winner={score.id === winner.id ? '' : undefined}>
              <span>{score.name}</span>
              <span className="fx-bar">
                <span style={{ transform: `scaleX(${score.votes / top})` }} />
              </span>
              <b>{score.votes}</b>
            </li>
          ))}
        </ol>
        <p className="fx-saved">
          {t('Saved to History. All {count} shops are back for the next fight.', { count: shopCount })}
        </p>
      </div>
      <Links groupId={groupId} t={t} />
    </section>
  );
}

function Links({ groupId, t }: { groupId: string; t: ReturnType<typeof useT> }) {
  return (
    <nav className="fx-links">
      <Link href={`/group/${groupId}/vote`} className="fx-button">
        ⚔️ {t('New fight')}
      </Link>
      <Link href={`/group/${groupId}/history`} className="fx-button fx-quiet">
        {t('History')}
      </Link>
      <Link href={`/group/${groupId}`} className="fx-button fx-quiet">
        {t('Home')}
      </Link>
    </nav>
  );
}
