import confettiLibrary from 'canvas-confetti';

let confetti: ReturnType<typeof confettiLibrary.create> | null = null;

export function fireConfetti() {
  // The default instance draws from a blob: worker, which our security policy blocks.
  confetti ??= confettiLibrary.create(undefined, { resize: true, useWorker: false });
  const throwSome = confetti;
  const end = Date.now() + 1500;

  const colors = ['#FF5A00', '#45B619', '#FFC233', '#3B82F6', '#8B5CF6'];

  const frame = () => {
    void throwSome({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
      colors,
    });
    void throwSome({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
      colors,
    });

    if (Date.now() < end) {
      requestAnimationFrame(frame);
    }
  };

  frame();
}
