'use client';

import { useEffect, useState } from 'react';
import {
  MUSIC_MUTED_EVENT,
  SOUND_BLOCKED_EVENT,
  SOUND_MUTED_EVENT,
  isMusicMuted,
  isSoundBlocked,
  isSoundMuted,
  setMusicMuted,
  setSoundMuted,
} from '@/lib/sound';
import { useT } from '@/components/LocaleProvider';

const NOTE = 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z';
const SPEAKER = 'M11 5 6.5 9H3v6h3.5L11 19zM15 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11';

function Icon({ path, off }: { path: string; off: boolean }) {
  return (
    <svg className="fx-icon" data-off={off ? '' : undefined} viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
      {off && <path className="fx-slash" d="M3 3l18 18" />}
    </svg>
  );
}

/** Music and sound switches, plus a hint while the phone is still waiting for a tap. */
export default function SoundButtons() {
  const t = useT();
  const [state, setState] = useState({ muted: false, musicMuted: false, blocked: false });

  useEffect(() => {
    const read = () =>
      setState({ muted: isSoundMuted(), musicMuted: isMusicMuted(), blocked: isSoundBlocked() });
    read();
    // Browsers settle on "blocked" a moment after the page asks for sound.
    const later = window.setTimeout(read, 600);
    const events = [SOUND_MUTED_EVENT, MUSIC_MUTED_EVENT, SOUND_BLOCKED_EVENT];
    events.forEach((name) => window.addEventListener(name, read));
    return () => {
      window.clearTimeout(later);
      events.forEach((name) => window.removeEventListener(name, read));
    };
  }, []);

  if (state.blocked && !state.muted) {
    return (
      <button type="button" className="fx-chip fx-tap-sound" aria-label={t('Tap for sound')}>
        <Icon path={SPEAKER} off />
        <span>{t('Tap for sound')}</span>
      </button>
    );
  }
  const musicOff = state.muted || state.musicMuted;
  return (
    <div className="fx-sound">
      <button
        type="button"
        className="fx-chip"
        aria-pressed={!musicOff}
        aria-label={musicOff ? t('Turn music on') : t('Turn music off')}
        onClick={() => {
          if (state.muted) setSoundMuted(false);
          setMusicMuted(!musicOff);
        }}
      >
        <Icon path={NOTE} off={musicOff} />
      </button>
      <button
        type="button"
        className="fx-chip"
        aria-pressed={!state.muted}
        aria-label={state.muted ? t('Unmute sound effects') : t('Mute sound effects')}
        onClick={() => setSoundMuted(!state.muted)}
      >
        <Icon path={SPEAKER} off={state.muted} />
      </button>
    </div>
  );
}
