import type { TimeOfDay } from './cast';

// Bulbs or bunting along two sagging strings: x runs 0–400, y follows a parabola.
const STRINGS = [
  { from: -10, to: 215, top: 14, sag: 34, count: 9 },
  { from: 195, to: 410, top: 8, sag: 40, count: 9 },
];
const HANGING = STRINGS.flatMap((string, s) =>
  Array.from({ length: string.count }, (_, i) => {
    const along = (i + 0.5) / string.count;
    return {
      x: Math.round(string.from + (string.to - string.from) * along),
      y: Math.round(string.top + string.sag * 4 * along * (1 - along)),
      i: s * string.count + i,
    };
  }),
);
const FLAGS = ['#E8480A', '#FFC233', '#2F8F0B', '#0A76B0', '#FFF7EB'];

/** Lit windows on a 6-wide grid; the pattern is fixed so server and browser agree. */
function windows(x: number, y: number, columns: number, rows: number) {
  const lit = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      if ((r * 7 + c * 5 + x) % 4 < 2) {
        lit.push(<rect key={`${x}-${r}-${c}`} x={x + c * 9} y={y + r * 12} width="4" height="6" />);
      }
    }
  }
  return lit;
}

/** Bulbs at night, bunting by day. The second length only hangs on wide screens. */
function Strings({ lit, second }: { lit: boolean; second?: boolean }) {
  return (
    <svg className={second ? 'fx-strings fx-strings-second' : 'fx-strings'} viewBox="0 0 400 90" preserveAspectRatio="xMidYMin slice">
      {STRINGS.map((s) => (
        <path
          key={s.from}
          d={`M${s.from} ${s.top}Q${(s.from + s.to) / 2} ${s.top + s.sag * 2} ${s.to} ${s.top}`}
          fill="none"
        />
      ))}
      {HANGING.map(({ x, y, i }) =>
        lit ? (
          <g key={i} className="fx-bulb" style={{ animationDelay: `${(i * 370) % 2400}ms` }}>
            <circle cx={x} cy={y + 6} r="9" opacity="0.22" />
            <circle cx={x} cy={y + 6} r="3.6" />
          </g>
        ) : (
          <path key={i} d={`M${x - 8} ${y - 1}h16l-8 17z`} fill={FLAGS[i % FLAGS.length]} stroke="none" />
        ),
      )}
    </svg>
  );
}

/** The street behind the fight: Kuala Lumpur's skyline, a string of lights and a tiled floor. */
export default function Stage({ time }: { time: TimeOfDay }) {
  return (
    <div className="fx-stage" data-time={time} aria-hidden="true">
      <div className="fx-orb" />
      <svg className="fx-skyline" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice">
        <g className="fx-far">
          <path d="M0 300V210h60v-40h50v60h40v-90h60v70h30v-50h54v60h46v-34h60v44h40v-76h50v50h70v-60h60v80h44v-50h56v36h40v-70h60v64h50v-40h60v54h50v-84h56v60h44v-30h60v116z" />
          {/* Merdeka 118 */}
          <path d="M262 300l4-190 14-34 5-62 5 62 14 34 6 190z" />
        </g>
        <g className="fx-near">
          {/* Petronas Twin Towers */}
          {[470, 548].map((x) => (
            <path
              key={x}
              d={`M${x} 300V150h4v-34h5V88h5V66h5V50l5-10 2-34 2 34 5 10v16h5v22h5v28h5v34h4v150z`}
            />
          ))}
          <path d="M518 176h32v8h-10l-6 10-6-10h-10z" />
          {/* KL Tower */}
          <path d="M770 300l6-148h-10l-8-14 6-12h12l4-14 3-62 3 62 4 14h12l6 12-8 14h-10l6 148z" />
          <path d="M0 300v-56h70v-20h60v30h80v-16h70v34h120v-22h70v28h230v-24h84v18h90v-40h66v30h80v-20h90v34h60v-28h90v52z" />
        </g>
        <g className="fx-windows">
          {windows(478, 160, 4, 9)}
          {windows(556, 160, 4, 9)}
          {windows(154, 160, 6, 6)}
          {windows(640, 190, 6, 5)}
          {windows(884, 176, 6, 6)}
          {windows(1010, 200, 6, 4)}
        </g>
      </svg>
      <div className="fx-floor">
        <div className="fx-tiles" />
      </div>
      <Strings lit={time === 'night'} />
      <Strings lit={time === 'night'} second />
    </div>
  );
}
