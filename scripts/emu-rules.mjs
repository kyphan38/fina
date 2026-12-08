// ---------------------------------------------------------------------------
// fina - Emulator copy of the security rules (npm run emu runs it)
//
// Same rules, but the allowed email is the emulator's fake account
// (EMULATOR_EMAIL in src/lib/emulator.ts). Output goes to .emulator/ (gitignored).
// ---------------------------------------------------------------------------

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const EMAIL = 'dev@fina.test';
const FILES = ['firestore.rules'];
const ALLOWED = /(request\.auth\.token\.email\s*==\s*)'[^']+'/g;

mkdirSync('.emulator', { recursive: true });
for (const file of FILES) {
  const src = readFileSync(file, 'utf8');
  if (!ALLOWED.test(src)) {
    console.error(`${file}: no allowed email found, cannot build emulator rules`);
    process.exit(1);
  }
  writeFileSync(`.emulator/${file}`, src.replace(ALLOWED, `$1'${EMAIL}'`));
}
console.log(`emulator rules written for ${EMAIL}`);
