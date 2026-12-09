// Every URL the old site served must still exist in the build (as page or redirect).
// Run after `npm run build`.
import { existsSync, readFileSync } from 'node:fs';

const urls = readFileSync('tests/fixtures/legacy-urls.txt', 'utf8').split('\n').filter(Boolean);
const missing = urls.filter((u) => !existsSync(`dist/${u}`));
for (const m of missing) console.error(`missing: /${m}`);
console.log(`${urls.length - missing.length}/${urls.length} legacy URLs present`);
process.exit(missing.length ? 1 : 0);
