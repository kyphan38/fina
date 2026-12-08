# Agent instructions (fina)

Workspace rules in `../AGENTS.md` also apply (small files, English in code, no em dash, no co-author, minimal UI copy).

## Code layout: keep files small
- Firestore calls live in `src/lib/` (for example `backup.ts`, `transactions.ts`), not in
  components. A screen's state can move to a hook in `src/hooks/` (see `useImportDraft`).

## UI copy: as little as possible
- In-app guide pages are the exception to minimal UI copy (`src/app/(main)/guide/page.tsx`, Vietnamese by owner choice). Update it with every feature change.

## Local emulator (no real Google sign-in)
- `npm run emu` (Auth + Firestore emulators, project `demo-fina`, data in `.emulator-data`, needs Java 21: `PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH`), then `npm run dev:emu` and tap Continue with Google: it signs in as `dev@fina.test` with no popup. `npm run seed` adds sample buckets and spending. The switch is `src/lib/emulator.ts`: off in production builds and on Vercel.

## Map
- Types & invariants: `src/types/fina.ts` (`Transaction` extends `HubFinaTxDoc` from `src/shared/contracts/hub-today.ts` - `hub` `/api/today` reads `users/{uid}/transactions` `occurredAt` and `source`).
- Firestore repos & pure math: `src/lib/transactions.ts`, `src/lib/buckets.ts`, `src/lib/cycle.ts`, `src/lib/tx-edit.ts`, `src/lib/people.ts`.
- Screens: `src/app/(main)/{log,summary,history,insights,salary,import,settings,guide}/page.tsx`.
- AI & Functions: `src/app/api/{insight,momo-import}/route.ts`, push reminders in `functions/src/`.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know
This version has breaking changes - APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.
This block is written and re-added by `next dev` - verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.
<!-- END:nextjs-agent-rules -->
