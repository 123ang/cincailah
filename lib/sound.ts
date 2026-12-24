// Sound effects and fight music, played through Web Audio. Phones only allow sound
// after a tap; once that has happened, everything here can play at any moment,
// which plain <audio> elements cannot do on iPhones.

const EFFECTS = {
  shutter: '/sounds/shutter.wav',
  drop: '/sounds/drop.wav',
  beep: '/sounds/beep.wav',
  fight: '/sounds/fight.mp3',
  vote: '/sounds/vote.wav',
  pop: '/sounds/pop.wav',
  tick: '/sounds/tick.wav',
  ko: '/sounds/ko.mp3',
  winner: '/sounds/winner.mp3',
} as const;
export type SoundEffect = keyof typeof EFFECTS;

// The file has 0.25 s of the loop on each side, so MP3 padding never reaches the
// loop points. Length comes from scripts/arena/make_audio.py (24 bars at 138 BPM).
const MUSIC = { url: '/sounds/arena-bgm.mp3', start: 0.125, length: (24 * 4 * 60) / 138 };
const MUSIC_VOLUME = 0.32;

const MUTED_KEY = 'cincailah:soundMuted';
const MUSIC_MUTED_KEY = 'cincailah:musicMuted';
export const SOUND_MUTED_EVENT = 'sound-muted-changed';
export const MUSIC_MUTED_EVENT = 'music-muted-changed';
/** Fired when sound starts or stops being allowed; see `isSoundBlocked`. */
export const SOUND_BLOCKED_EVENT = 'sound-blocked-changed';

function readFlag(key: string, unset = false): boolean {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? unset : value === '1';
  } catch {
    return unset;
  }
}

function writeFlag(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* storage blocked: the toggle still works for this page view */
  }
}

// Kept here as well, so muting works when storage is blocked.
let muted: boolean | null = null;
let musicMuted: boolean | null = null;

/** Global mute: effects and music. Stored per browser. */
export function isSoundMuted(): boolean {
  return (muted ??= readFlag(MUTED_KEY));
}

export function setSoundMuted(value: boolean) {
  muted = value;
  writeFlag(MUTED_KEY, value);
  window.dispatchEvent(new CustomEvent(SOUND_MUTED_EVENT, { detail: value }));
  applyVolume();
}

/** The fight music is off until someone turns it on. Effects are not affected. */
export function isMusicMuted(): boolean {
  return (musicMuted ??= readFlag(MUSIC_MUTED_KEY, true));
}

export function setMusicMuted(value: boolean) {
  musicMuted = value;
  writeFlag(MUSIC_MUTED_KEY, value);
  window.dispatchEvent(new CustomEvent(MUSIC_MUTED_EVENT, { detail: value }));
  applyVolume();
  if (!value && wantMusic) void startMusic();
}

// ---------------------------------------------------------------- engine

let context: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let music: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let wantMusic = false;
let musicSpeed = 1;
const buffers = new Map<string, Promise<AudioBuffer>>();
const playing = new Map<SoundEffect, Set<AudioBufferSourceNode>>();

function getContext(): AudioContext | null {
  if (context) return context;
  if (typeof window === 'undefined') return null;
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return null;
  try {
    context = new Context();
  } catch {
    return null;
  }
  master = context.createGain();
  master.connect(context.destination);
  musicGain = context.createGain();
  musicGain.connect(master);
  applyVolume();
  context.addEventListener('statechange', () => {
    window.dispatchEvent(new CustomEvent(SOUND_BLOCKED_EVENT));
    if (context?.state === 'running' && wantMusic) void startMusic();
  });
  return context;
}

function applyVolume() {
  if (!context || !master || !musicGain) return;
  master.gain.setTargetAtTime(isSoundMuted() ? 0 : 1, context.currentTime, 0.02);
  musicGain.gain.setTargetAtTime(isMusicMuted() ? 0 : MUSIC_VOLUME, context.currentTime, 0.08);
}

function load(url: string): Promise<AudioBuffer> {
  let buffer = buffers.get(url);
  if (!buffer) {
    buffer = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${url}: ${res.status}`);
        return res.arrayBuffer();
      })
      .then((data) => {
        const ctx = getContext();
        if (!ctx) throw new Error('No Web Audio');
        return ctx.decodeAudioData(data);
      });
    buffer.catch(() => buffers.delete(url)); // offline for a moment: try again next time
    buffers.set(url, buffer);
  }
  return buffer;
}

/** True while the browser is still waiting for a tap before it allows sound. */
export function isSoundBlocked(): boolean {
  return Boolean(context && context.state !== 'running' && !document.hidden);
}

/**
 * Call once per page. The first tap or key press anywhere turns sound on, and it
 * comes back after a phone call or after switching apps.
 */
export function enableSound(): () => void {
  const wake = () => {
    const ctx = getContext();
    if (!ctx || ctx.state === 'running') return;
    // iPhones only unlock when something is actually started inside the tap.
    const silence = ctx.createBufferSource();
    silence.buffer = ctx.createBuffer(1, 1, 22050);
    silence.connect(ctx.destination);
    silence.start();
    void ctx.resume().catch(() => undefined);
  };
  const onVisibility = () => {
    if (!context) return;
    if (document.hidden) void context.suspend().catch(() => undefined);
    else void context.resume().catch(() => undefined);
  };
  const gestures = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
  gestures.forEach((name) => window.addEventListener(name, wake, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    gestures.forEach((name) => window.removeEventListener(name, wake, { capture: true }));
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

/** Downloads sounds ahead of time so they play the moment they are needed. */
export function preloadSounds(names: SoundEffect[], withMusic = false) {
  if (!getContext()) return;
  for (const name of names) void load(EFFECTS[name]).catch(() => undefined);
  if (withMusic && !isMusicMuted()) void load(MUSIC.url).catch(() => undefined);
}

export async function playSound(
  name: SoundEffect,
  { volume = 1, speed = 1 }: { volume?: number; speed?: number } = {},
) {
  const ctx = getContext();
  if (!ctx || !master || isSoundMuted()) return;
  const askedAt = performance.now();
  try {
    const buffer = await load(EFFECTS[name]);
    // Still blocked, or it took too long to download: silence beats a late sound.
    if (ctx.state !== 'running' || performance.now() - askedAt > 700) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(master);
    const active = playing.get(name) ?? new Set();
    playing.set(name, active.add(source));
    source.onended = () => active.delete(source);
    source.start();
  } catch {
    /* sound is never worth an error message */
  }
}

export function stopSound(name: SoundEffect) {
  playing.get(name)?.forEach((source) => {
    try {
      source.stop();
    } catch {
      /* already over */
    }
  });
}

/** Starts the fight music, or remembers to start it once it is turned on and sound is allowed. */
export async function startMusic() {
  wantMusic = true;
  if (isMusicMuted()) return;
  const ctx = getContext();
  if (!ctx || !musicGain || music) return;
  try {
    const buffer = await load(MUSIC.url);
    if (!wantMusic || music || ctx.state !== 'running') return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = MUSIC.start;
    source.loopEnd = MUSIC.start + MUSIC.length;
    source.playbackRate.value = musicSpeed;
    const gain = ctx.createGain();
    source.connect(gain).connect(musicGain);
    // Begin on the first beat, which is 0.25 s into the file.
    source.start(0, 0.25);
    music = { source, gain };
  } catch {
    /* no music, the fight goes on */
  }
}

export function stopMusic(fadeSeconds = 0.4) {
  wantMusic = false;
  musicSpeed = 1;
  if (!music || !context) return;
  const { source, gain } = music;
  music = null;
  gain.gain.setTargetAtTime(0, context.currentTime, fadeSeconds / 3);
  source.stop(context.currentTime + fadeSeconds + 0.1);
}

/** 1 is normal; a little faster for the last seconds of a fight. */
export function setMusicSpeed(speed: number) {
  musicSpeed = speed;
  if (music && context) music.source.playbackRate.setTargetAtTime(speed, context.currentTime, 0.3);
}
