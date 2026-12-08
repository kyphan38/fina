'use client';

// Error boundary for the main screens. Next wraps each route segment in this
// file, so an error in /log does not take /history down. The nav lives in the
// layout above, so it stays.
//
// Next 16: the prop is `retry` (re-fetch and re-render), not `reset`.

import { useEffect } from 'react';
import { reportError } from '@/shared/errors/reportErrors';

export default function MainError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Only the error name, message and digest: no amounts, notes or uid in the console.
    console.error('[fina] screen crashed:', error.name, error.message, error.digest ?? '');
    reportError('fina', error);
  }, [error]);

  return (
    <div className="mt-6 flex flex-col items-start gap-3 rounded-[10px] border border-line bg-surface p-4">
      <h2 className="text-base font-semibold text-ink">This screen stopped working</h2>
      <p className="text-[13px] text-muted">Your data is safe.</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-[10px] bg-ink px-4 py-2 text-sm font-semibold text-bg active:scale-[0.99]"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted active:scale-[0.99]"
        >
          Reload app
        </button>
      </div>
    </div>
  );
}
