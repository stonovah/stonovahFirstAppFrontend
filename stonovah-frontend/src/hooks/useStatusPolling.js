import { useEffect } from 'react';

export default function useStatusPolling({ enabled = false, check, intervalMs = 30_000, immediate = false } = {}) {
  useEffect(() => {
    if (!enabled || typeof check !== 'function') return undefined;

    let active = true;
    let inFlight = false;
    let timer;

    const run = async () => {
      if (!active || inFlight || document.hidden) return;
      inFlight = true;
      try {
        await check();
      } catch {
        inFlight = false;
        return;
      } finally {
        inFlight = false;
      }
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await run();
        if (active) schedule();
      }, intervalMs);
    };

    const onReturn = () => {
      if (!active || document.hidden) return;
      clearTimeout(timer);
      void run().then(schedule);
    };

    if (immediate) void run();
    schedule();
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);

    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [enabled, check, intervalMs, immediate]);
}
