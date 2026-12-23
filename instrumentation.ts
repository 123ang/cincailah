import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      tracesSampleRate: 0.1,
      enabled: Boolean(process.env.SENTRY_DSN),
    });
  }

  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PHASE !== 'phase-production-build') {
    const { resumeVoteTimers } = await import('./lib/vote-timer');
    // Not awaited: the site must come up even if the database is still starting.
    resumeVoteTimers().catch((error) => console.error('Could not resume vote timers:', error));
  }
}

export const onRequestError = Sentry.captureRequestError;
