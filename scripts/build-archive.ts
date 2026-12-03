/** Write the archive the browser loads: npx tsx scripts/build-archive.ts <out.json>. Run by the Vite build. */
import { writeFileSync } from 'node:fs';
import { archiveJson } from '../src/graph/make-archive';

const out = process.argv[2];
if (!out) throw new Error('Usage: build-archive.ts <out.json>');
writeFileSync(out, archiveJson());
