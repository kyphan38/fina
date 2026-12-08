// ---------------------------------------------------------------------------
// fina - Seed sample buckets and spending in the EMULATOR (never the real project)
//
//   npm run seed     (after one sign-in with npm run dev:emu)
//
// Finds the fake account's uid in the Auth emulator, then writes over REST
// with "Bearer owner" (emulator only, skips the rules).
// ---------------------------------------------------------------------------

import { SEED_BUCKETS } from '../src/types/fina.ts';
import { cycleOf } from '../src/lib/cycle.ts';

const PROJECT = 'demo-fina';
const EMAIL = 'dev@fina.test';
const AUTH = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}`;
const DB = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const DAY = 86_400_000;

async function findUid() {
  const res = await fetch(`${AUTH}/accounts:lookup`, {
    method: 'POST',
    headers: OWNER,
    body: JSON.stringify({ email: [EMAIL] }),
  });
  if (!res.ok) throw new Error(`Auth emulator: ${res.status}. Is npm run emu running?`);
  const uid = (await res.json()).users?.[0]?.localId;
  if (!uid) throw new Error(`No ${EMAIL} yet. Sign in once with npm run dev:emu, then rerun.`);
  return uid;
}

function value(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  return { mapValue: { fields: fields(v) } };
}
function fields(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, value(v)]));
}
async function put(path, data) {
  const res = await fetch(`${DB}/${path}`, { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields: fields(data) }) });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
}

const uid = await findUid();
const now = Date.now();

for (const b of SEED_BUCKETS) {
  await put(`users/${uid}/buckets/${b.id}`, {
    name: b.name, kind: b.kind, bank: b.bank, standardVnd: b.standardVnd, hint: b.hint,
    balanceVnd: 0, order: b.order, active: true, evenlySpent: b.evenlySpent,
    createdAt: now, updatedAt: now,
  });
}

const SPENDING = [
  ['food', 45_000, 'Pho', 0],
  ['food', 32_000, 'Coffee', 0],
  ['food', 180_000, 'BHX', 1],
  ['social', 250_000, 'Team dinner', 2],
  ['tech', 120_000, 'Gemini', 3],
  ['utilities', 100_000, 'Phone top-up', 4],
];
for (const [i, [bucketId, amountVnd, note, daysAgo]] of SPENDING.entries()) {
  const occurredAt = now - daysAgo * DAY - i * 60_000;
  const bucket = SEED_BUCKETS.find((b) => b.id === bucketId);
  await put(`users/${uid}/transactions/seed-${i}`, {
    occurredAt, cycle: cycleOf(new Date(occurredAt)), bucketId, bank: bucket.bank,
    amountVnd, direction: 'out', note, source: 'web', createdAt: occurredAt, updatedAt: occurredAt,
  });
}

console.log(`Seeded ${SEED_BUCKETS.length} buckets and ${SPENDING.length} transactions for ${uid}.`);
