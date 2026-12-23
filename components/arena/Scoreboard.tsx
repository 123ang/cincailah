import type { useT } from '@/components/LocaleProvider';

export type Person = { id: string; displayName: string; avatarUrl?: string | null };

const FACE_COLOURS = ['#E8480A', '#0A76B0', '#2F8F0B', '#6D2CB7', '#B4305A', '#8A5A00'];
const MOST_FACES = 8; // what fits on one line of the board

export function Face({
  person,
  place,
  state,
}: {
  person: Person;
  /** Position in the group's member list; decides the colour. */
  place: number;
  state?: 'voted' | 'here' | 'away';
}) {
  return (
    <span
      className="fx-face"
      data-state={state}
      style={{ backgroundColor: FACE_COLOURS[place % FACE_COLOURS.length] }}
      title={person.displayName}
    >
      {person.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatars come from any host
        <img src={person.avatarUrl} alt="" referrerPolicy="no-referrer" />
      ) : (
        [...person.displayName.trim()][0]?.toUpperCase() ?? '?'
      )}
      {state === 'voted' && <span className="fx-tick">✓</span>}
    </span>
  );
}

/** The clock, and who has voted (never what they voted for). */
export default function Scoreboard({
  secondsLeft,
  label,
  members,
  votedIds,
  hereIds,
  t,
}: {
  secondsLeft: number;
  label: string;
  members: Person[];
  votedIds: Set<string>;
  hereIds: Set<string>;
  t: ReturnType<typeof useT>;
}) {
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');
  const voted = members.filter((member) => votedIds.has(member.id)).length;
  const rank = (member: Person) => (votedIds.has(member.id) ? 0 : hereIds.has(member.id) ? 1 : 2);
  const ordered = [...members].sort((a, b) => rank(a) - rank(b));
  const shown = ordered.slice(0, ordered.length > MOST_FACES ? MOST_FACES - 1 : MOST_FACES);

  return (
    <section className="fx-board" data-urgent={secondsLeft <= 30 ? '' : undefined}>
      <p className="fx-board-label">{label}</p>
      <p className="fx-clock" role="timer" aria-label={`${minutes}:${seconds}`}>
        {[...`${minutes}:${seconds}`].map((char, i) => (
          <span key={i} className={char === ':' ? 'fx-colon' : 'fx-digit'}>
            {char}
          </span>
        ))}
      </p>
      <div className="fx-faces">
        {shown.map((member) => (
          <Face
            key={member.id}
            person={member}
            place={members.indexOf(member)}
            state={votedIds.has(member.id) ? 'voted' : hereIds.has(member.id) ? 'here' : 'away'}
          />
        ))}
        {ordered.length > shown.length && <span className="fx-more">+{ordered.length - shown.length}</span>}
      </div>
      <p className="fx-board-label">
        {t('{voted} of {count} voted', { voted, count: members.length })}
      </p>
    </section>
  );
}
