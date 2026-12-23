import { Duel } from './Poster';

/** The roller shutter that slams down over any page and rolls up on the fight. */
export default function Shutter({
  title,
  message,
  opening,
}: {
  title: string;
  message: string;
  opening: boolean;
}) {
  return (
    <div className="fx-shutter" data-opening={opening ? '' : undefined} role="status">
      <div className="fx-shutter-paint">
        <Duel />
        <strong className="fx-title">{title}</strong>
        <span className="fx-shutter-text">{message}</span>
      </div>
    </div>
  );
}
