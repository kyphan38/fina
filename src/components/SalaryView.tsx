'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import AmountSheet from '@/components/AmountSheet';
import SalaryGate from '@/components/SalaryGate';
import WordSelect from '@/components/WordSelect';
import { useAuth } from '@/contexts/AuthContext';
import { clockStore } from '@/lib/clock';
// cycleLabel only turns 'YYYY-MM' into a month name, so it can be shared.
import { cycleLabel as monthLabel } from '@/lib/cycle';
import { gateStore } from '@/lib/gate';
import { formatVnd } from '@/lib/money';
import {
  average,
  byYear,
  monthOf,
  openMonths,
  removeSalary,
  setSalary,
  watchSalaries,
} from '@/lib/salary';
import type { Salary } from '@/types/fina';

export default function SalaryView() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;

  // The server always renders LOCKED; the client reads the real session right after hydration.
  const unlocked = useSyncExternalStore(
    gateStore.subscribe,
    gateStore.get,
    gateStore.getServer,
  );

  const [rows, setRows] = useState<Salary[]>([]);
  const [editing, setEditing] = useState<string | null>(null);

  const now = useSyncExternalStore(clockStore.subscribe, clockStore.get, clockStore.getServer);
  const currentMonth = useMemo(() => monthOf(new Date(now)), [now]);

  useEffect(() => {
    if (!uid || !unlocked) return;
    return watchSalaries(uid, setRows);
  }, [uid, unlocked]);

  const years = useMemo(() => byYear(rows), [rows]);
  const avg = useMemo(() => average(rows), [rows]);
  const thisMonth = rows.find((r) => r.month === currentMonth) ?? null;

  if (!unlocked) return <SalaryGate />;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none pb-6">
      <header className="flex items-center justify-between border-b border-line pb-2.5 pt-3">
        <h1 className="text-xl font-semibold">Salary</h1>
        <button
          type="button"
          onClick={() => {
            gateStore.lock();
            setRows([]);
          }}
          className="text-[13px] text-faint hover:text-ink"
        >
          Lock
        </button>
      </header>

      <Block title={monthLabel(currentMonth).month}>
        <div className="flex items-baseline justify-between">
          <span className="text-[26px] font-semibold">
            {thisMonth ? formatVnd(thisMonth.amountVnd) : '-'}
          </span>
          <button
            type="button"
            onClick={() => setEditing(currentMonth)}
            className="rounded-[10px] border border-line px-3 py-1.5 text-xs"
          >
            {thisMonth ? 'Change' : 'Add'}
          </button>
        </div>
        {thisMonth?.note && <p className="mt-1 text-xs text-muted">{thisMonth.note}</p>}
      </Block>

      {rows.length > 0 && (
        <Block title="By month">
          <Chart rows={rows} />
        </Block>
      )}

      {years.length > 0 && (
        <Block title="By year">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="text-faint">
                <th className="pb-1.5 text-left font-medium">Year</th>
                <th className="pb-1.5 font-medium">Months</th>
                <th className="pb-1.5 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.year} className="border-t border-line">
                  <td className="py-1.5 text-left">{y.year}</td>
                  <td>{y.months}</td>
                  <td className="font-semibold">{formatVnd(y.totalVnd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-faint">
            Average of {rows.length} month{rows.length === 1 ? '' : 's'}: {formatVnd(avg)}.
            Missing months skipped.
          </p>
        </Block>
      )}

      <Block
        title="All entries"
        action={
          <WordSelect value="" onChange={(e) => setEditing(e.target.value)} aria-label="Add month">
            <option value="" disabled>
              add month
            </option>
            {openMonths(rows, currentMonth).map((id) => (
              <option key={id} value={id}>
                {shortMonth(id)}
              </option>
            ))}
          </WordSelect>
        }
      >
        {rows.length === 0 ? (
          <p className="text-xs text-muted">Nothing recorded yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-xs">
            {rows.map((r) => {
              return (
                <li key={r.month} className="flex items-baseline gap-2.5 border-t border-line pt-1.5">
                  <span className="w-20 shrink-0 text-muted">
                    {shortMonth(r.month)}
                  </span>
                  <span className="font-medium">{formatVnd(r.amountVnd)}</span>
                  <span className="ml-auto flex shrink-0 gap-3">
                    <button
                      type="button"
                      onClick={() => setEditing(r.month)}
                      className="text-faint hover:text-ink active:text-ink"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => uid && void removeSalary(uid, r.month)}
                      className="text-faint hover:text-ink active:text-ink"
                    >
                      Delete
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Block>

      {editing && (
        <AmountSheet
          title={`Salary for ${shortMonth(editing)}`}
          confirmLabel="Save"
          onCancel={() => setEditing(null)}
          onConfirm={async (amountVnd, note) => {
            if (uid) await setSalary(uid, editing, amountVnd, note);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

/**
 * Bars are DIRECT children of the fixed-height frame - `height: %` only
 * resolves when the parent has a definite height. One more auto-height
 * wrapper and every bar drops to the same size, like a chart with no data.
 */
function Chart({ rows }: { rows: Salary[] }) {
  // Oldest first, read left to right. At most the last 12 months, to fit the screen.
  const recent = [...rows].reverse().slice(-12);
  const peak = Math.max(...recent.map((r) => r.amountVnd), 1);

  return (
    <>
      <div className="flex h-28 items-end gap-1.5">
        {recent.map((r) => (
          <span
            key={r.month}
            title={`${monthLabel(r.month).month}: ${formatVnd(r.amountVnd)}`}
            className="flex-1 rounded-t-[3px]"
            style={{
              height: `${Math.max(0, (r.amountVnd / peak) * 100)}%`,
              minHeight: r.amountVnd > 0 ? 3 : 0,
              background: 'var(--b6)',
            }}
          />
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {recent.map((r) => (
          <span key={r.month} className="flex-1 text-center text-[10px] text-faint">
            {monthLabel(r.month).month.slice(0, 3)}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-faint">
        Peak {formatVnd(peak)}.
      </p>
    </>
  );
}

/** 'Sep 2026' */
function shortMonth(id: string): string {
  const { month, year } = monthLabel(id);
  return `${month.slice(0, 3)} ${year}`;
}

function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-5 rounded-[10px] border border-line bg-surface px-4 py-3">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-[13px] font-medium text-muted">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
