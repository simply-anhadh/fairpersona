// Copies the question bank, skills list and grading code from the web app
// into functions/src/shared so the server grades with the same source.
// The copies are generated: edit the originals under ../src instead.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appSrc = join(here, '..', '..', 'src');
const out = join(here, '..', 'src', 'shared');
mkdirSync(out, { recursive: true });

const files = [
  ['types/index.ts', 'types.ts'],
  ['data/questionBank.ts', 'questionBank.ts'],
  ['utils/skillsData.ts', 'skillsData.ts'],
  ['utils/testGenerator.ts', 'testGenerator.ts'],
];

for (const [from, to] of files) {
  const text = readFileSync(join(appSrc, from), 'utf8')
    .replaceAll("from '../types'", "from './types'")
    .replaceAll("from '../data/questionBank'", "from './questionBank'");
  writeFileSync(join(out, to), `// Generated from src/${from} by scripts/sync-shared.mjs. Do not edit.\n${text}`);
}
