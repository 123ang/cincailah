import Stage from './Stage';
import type { TimeOfDay } from './cast';

/** Two foods squaring up. */
export function Duel() {
  return (
    <span className="fx-duel" aria-hidden="true">
      {/* eslint-disable @next/next/no-img-element -- small local stickers, already sized */}
      <img src="/arena/noodles.webp" alt="" className="fx-duel-left" />
      <img src="/arena/burger.webp" alt="" className="fx-duel-right" />
      {/* eslint-enable @next/next/no-img-element */}
    </span>
  );
}

/** The "tonight's fight" picture on the start page. */
export default function Poster({ time, children }: { time: TimeOfDay; children?: React.ReactNode }) {
  return (
    <div className="fx-poster">
      <Stage time={time} />
      <Duel />
      {children}
    </div>
  );
}
