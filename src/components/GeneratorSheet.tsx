'use client';

import { useState } from 'react';

import Numpad from '@/components/Numpad';
import { allocate, type Allocation, fitGoalsToBudget } from '@/lib/generator';
import { applyCyclePlan } from '@/lib/cycles';
import { cycleLabel, cycleRange } from '@/lib/cycle';
import { formatTyped, formatVnd, fromVnd, pressKey, toVnd } from '@/lib/money';
import { bucketAccent } from '@/lib/bucket-color';
import type { Bucket } from '@/types/fina';
import SheetShell from '@/components/SheetShell';
import { useLocalDraft } from '@/hooks/useLocalDraft';

/**
 * Generator - an INDEPENDENT tool. It never syncs back into the running
 * cycle's `limits`; `limits` were frozen when the cycle opened.
 *
 * Groups are fixed amounts, ETF takes the rest. Percentages are derived.
 */
export default function GeneratorSheet({
  uid,
  cycleId,
  cycleClosed,
  buckets,
  goalsBudgetVnd,
  onClose,
}: {
  uid: string;
  cycleId: string;
  cycleClosed: boolean;
  buckets: Bucket[];
  goalsBudgetVnd: number;
  onClose: () => void;
}) {
  // Starts empty, nothing prefilled. The amount to split is the leftover plus
  // what just came in - only the user knows it; the app no longer tracks cash flow.
  // Amount and edits are kept per cycle until applied, so a reload or a
  // closed sheet does not lose them.
  const draftKey = `fina.generatorDraft.${uid}.${cycleId}`;
  const [buf, setBuf] = useLocalDraft<string>(`${draftKey}.buf`, '');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Manual edits live only for this cycle. Next month the Generator starts
  // from the standard again - that is what "short-term adjustment" means.
  const [edits, setEdits] = useLocalDraft<Record<string, string>>(`${draftKey}.edits`, {});

  const divide = toVnd(buf) ?? 0;
  const overrides: Record<string, number> = {};
  for (const [id, raw] of Object.entries(edits)) {
    const v = raw.trim() === '' || raw.trim() === '0' ? 0 : toVnd(raw);
    if (v !== null) overrides[id] = v;
  }
  // Goal needs as of just before this cycle opens: this allocation is one of
  // the months left.
  const r = allocate(divide, buckets, overrides, new Date(cycleRange(cycleId).startAt - 1));
  const { month } = cycleLabel(cycleId);
  const edited = Object.keys(overrides).length > 0;

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      const limits: Record<string, number> = {};
      for (const a of r.monthly) limits[a.bucket.id] = a.amountVnd;

      // ETF is not here: the user logs it when the money actually moves to VPS.
      const fundAllocations: Record<string, number> = {};
      for (const a of [...r.funds, ...r.goals]) fundAllocations[a.bucket.id] = a.amountVnd;

      await applyCyclePlan(uid, cycleId, { divideVnd: divide, limits, fundAllocations });
      setBuf('');
      setEdits({});
      onClose();
    } catch (err) {
      setError(`Could not apply (${(err as { code?: string })?.code ?? 'unknown'}).`);
      setBusy(false);
    }
  };

  return (
    <SheetShell
      onClose={onClose}
      label="To divide"
      z={20}
      dim={30}
      locked={busy}
      className="max-h-[88dvh] overflow-y-auto overflow-x-hidden overscroll-x-none rounded-t-2xl border-t border-line bg-surface px-4 pt-3"
      header={
        <div className="flex items-baseline justify-between pb-1">
          <span className="text-xs font-semibold">To divide</span>
          <span className={`text-[30px] leading-none font-medium ${buf ? '' : 'text-faint'}`}>
            {formatTyped(buf) || '0'}
          </span>
        </div>
      }
    >

      <Group title="VCB - Monthly" total={r.monthlyTotalVnd} divide={divide}>
        {r.monthly.map((a) => (
          <Row key={a.bucket.id} a={a} edits={edits} setEdits={setEdits} />
        ))}
      </Group>

      <Group title="BIDV - Funds" total={r.fundsTotalVnd} divide={divide}>
        {r.funds.map((a) => (
          <Row key={a.bucket.id} a={a} edits={edits} setEdits={setEdits} />
        ))}
      </Group>

      {r.goals.length > 0 && (
        <Group title="BIDV - Goals" total={r.goalsTotalVnd} divide={divide}>
          {r.goals.map((a) => (
            <Row key={a.bucket.id} a={a} edits={edits} setEdits={setEdits} />
          ))}
          {r.goalsTotalVnd > goalsBudgetVnd && (
            <li className="flex items-baseline justify-between gap-3 pt-0.5 text-[11px] font-medium text-down">
              <span>
                {formatVnd(r.goalsTotalVnd - goalsBudgetVnd)} over the goals budget (
                {formatVnd(goalsBudgetVnd)})
              </span>
              <button
                type="button"
                onClick={() => {
                  // r.goals is already in priority order (openGoals sorts by order).
                  const fit = fitGoalsToBudget(
                    r.goals.map((a) => ({ id: a.bucket.id, amountVnd: a.amountVnd })),
                    goalsBudgetVnd,
                  );
                  setEdits((prev) => ({
                    ...prev,
                    ...Object.fromEntries(Object.entries(fit).map(([id, v]) => [id, fromVnd(v)])),
                  }));
                }}
                className="shrink-0 text-ink"
              >
                fit to budget
              </button>
            </li>
          )}
        </Group>
      )}

      <section className="mt-3 border-t border-line pt-2">
        <div className="flex items-baseline justify-between text-sm font-semibold">
          <span>ETF</span>
          <span className={r.etfVnd < 0 ? 'text-over' : ''}>
            {formatVnd(r.etfVnd)} · {Math.round(r.etfPercent)}%
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-faint">
          {r.etfVnd < 0
            ? `The amount is ${formatVnd(-r.etfVnd)} short of the allocations.`
            : 'Whatever is left after the fixed amounts.'}
          {edited && ' Edits apply to this cycle only.'}
        </p>
      </section>

      {confirming ? (
        <div className="mt-3 rounded-[10px] border border-line px-3 py-3">
          <p className="text-sm font-semibold">Apply to {month}?</p>
          <ul className="mt-2 flex flex-col gap-1 text-xs">
            <li className="flex justify-between">
              <span className="text-muted">To divide</span>
              <b className="font-semibold">{formatVnd(divide)}</b>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Monthly limits</span>
              <b className="font-semibold">{formatVnd(r.monthlyTotalVnd)}</b>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Into BIDV funds</span>
              <b className="font-semibold">{formatVnd(r.fundsTotalVnd)}</b>
            </li>
            {r.goals.length > 0 && (
              <li className="flex justify-between">
                <span className="text-muted">Into goals</span>
                <b className="font-semibold">{formatVnd(r.goalsTotalVnd)}</b>
              </li>
            )}
            <li className="flex justify-between border-t border-line pt-1">
              <span className="text-muted">Left for VPS, by hand</span>
              <b className={`font-semibold ${r.etfVnd < 0 ? 'text-over' : ''}`}>
                {formatVnd(r.etfVnd)}
              </b>
            </li>
          </ul>
          {edited && (
            <p className="mt-2 text-[11px] text-faint">
              Replaces this cycle&rsquo;s allocation - it does not add to it.
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={apply}
            className="mt-3 w-full rounded-[10px] bg-ink py-3 text-sm font-semibold text-bg disabled:opacity-30"
          >
            {busy ? 'Applying…' : `Apply to ${month}`}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="mt-1 w-full py-2 text-xs text-muted"
          >
            Back
          </button>
        </div>
      ) : (
        <div className="mt-3">
          <Numpad
            onKey={(k) => setBuf((cur) => pressKey(cur, k))}
            canSave={divide > 0 && !cycleClosed}
            saveLabel={cycleClosed ? 'Cycle is closed' : `Apply to ${month}`}
            onSave={() => setConfirming(true)}
          />
        </div>
      )}

      {error && <p className="mt-2 text-xs font-medium text-over">{error}</p>}
      <button
        type="button"
        onClick={onClose}
        className="mb-3 w-full py-2 text-center text-xs text-muted"
      >
        Close
      </button>
    </SheetShell>
  );
}

function Group({
  title,
  total,
  divide,
  children,
}: {
  title: string;
  total: number;
  divide: number;
  children: React.ReactNode;
}) {
  const pct = divide > 0 ? Math.round((total / divide) * 100) : 0;
  return (
    <section className="mt-3 border-t border-line pt-2">
      <div className="flex items-baseline justify-between text-sm font-semibold">
        <span>{title}</span>
        <span>
          {formatVnd(total)} · {pct}%
        </span>
      </div>
      <ul className="mt-1 flex flex-col gap-0.5">{children}</ul>
    </section>
  );
}

function Row({
  a,
  edits,
  setEdits,
}: {
  a: Allocation;
  edits: Record<string, string>;
  setEdits: (fn: (e: Record<string, string>) => Record<string, string>) => void;
}) {
  const off = a.deltaVnd !== 0;
  return (
    <li className="flex items-center gap-2 py-0.5 text-xs">
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <i
          aria-hidden
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: bucketAccent(a.bucket.id) }}
        />
        <span className="truncate">{a.bucket.name}</span>
        {a.needVnd !== null && (
          <span className={`shrink-0 ${a.belowNeed ? 'font-semibold text-down' : 'text-faint'}`}>
            needs {formatVnd(a.needVnd)}
          </span>
        )}
      </span>

      {off && (
        <span
          className={`${a.deltaVnd > 0 ? 'text-up' : 'text-down'} ${
            a.farFromStandard ? 'font-semibold' : ''
          }`}
        >
          {a.deltaVnd > 0 ? '+' : '−'}
          {formatVnd(Math.abs(a.deltaVnd))}
        </span>
      )}

      <span className="w-10 text-right text-faint">{Math.round(a.percent)}%</span>

      <input
        value={edits[a.bucket.id] ?? fromVnd(a.standardVnd)}
        inputMode="decimal"
        aria-label={`${a.bucket.name} amount`}
        onChange={(e) => setEdits((prev) => ({ ...prev, [a.bucket.id]: e.target.value }))}
        className={`w-20 rounded-md border bg-surface-2 px-2 py-1 text-right text-xs ${
          a.belowNeed
            ? 'border-down font-semibold'
            : a.farFromStandard
              ? a.deltaVnd > 0
                ? 'border-up'
                : 'border-down'
              : 'border-line'
        }`}
      />
    </li>
  );
}
