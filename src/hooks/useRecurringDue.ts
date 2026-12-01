'use client';

import { useEffect, useMemo, useState } from 'react';

import { cycleRange } from '@/lib/cycle';
import { dueItems, EMPTY_RECURRING, recurringLogged, type RecurringDoc } from '@/lib/recurring';
import { markRecurringDone, unmarkRecurringDone, watchRecurring } from '@/lib/recurring-store';
import type { Transaction } from '@/types/fina';

/**
 * F2: recurring entries due on Log. `now` is the screen's clock tick, so an
 * item appears on its day without a reload.
 */
export function useRecurringDue(uid: string | null, cycle: string, now: number) {
  const [doc, setDoc] = useState<RecurringDoc>(EMPTY_RECURRING);

  useEffect(() => {
    if (!uid) return;
    return watchRecurring(uid, setDoc);
  }, [uid]);

  const due = useMemo(() => dueItems(doc, cycle, cycleRange(cycle), now), [doc, cycle, now]);
  const markDone = (id: string) => {
    if (uid) void markRecurringDone(uid, id, cycle).catch(() => {});
  };
  const unmarkDone = (id: string) => {
    if (uid) void unmarkRecurringDone(uid, id).catch(() => {});
  };

  // The item "log" put in the form. The next Save decides whether it was logged.
  const [pendingId, setPendingId] = useState<string | null>(null);
  /** Call after every successful Save. Returns the item it marked done, or null. */
  const settle = (saved: Transaction): string | null => {
    const id = recurringLogged(pendingId, due, saved);
    setPendingId(null);
    if (id) markDone(id);
    return id;
  };

  return { due, skip: markDone, fill: setPendingId, settle, unmarkDone };
}
