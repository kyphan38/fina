// Motion helpers with no React, so `node --test` can cover them.

export { reducedMotion, leavingItems, sheetShouldClose, dragOffset } from '@/shared/motion/motion';

/** How full a bar is, 0 to 1. No limit, a bad number or a negative use gives 0. */
export function barScale(used: number, limit: number | undefined): number {
  if (limit === undefined || !(limit > 0) || !Number.isFinite(used)) return 0;
  return Math.min(1, Math.max(0, used / limit));
}

/**
 * Which rows a live update added or removed. More than `maxDelta` changes
 * means the list was swapped (another cycle or filter, a big import), not
 * edited, so it returns null and nothing should animate.
 */
export function rowChanges(
  prevIds: string[],
  nextIds: string[],
  maxDelta = 3,
): { added: string[]; removed: string[] } | null {
  const before = new Set(prevIds);
  const after = new Set(nextIds);
  const added = nextIds.filter((id) => !before.has(id));
  const removed = prevIds.filter((id) => !after.has(id));
  return added.length + removed.length > maxDelta ? null : { added, removed };
}
