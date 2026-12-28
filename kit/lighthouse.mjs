// node lighthouse.mjs <url> <out-folder> [name]
// Lighthouse phone scores with full motion, plus the reports. Downloads Lighthouse from npm the first time (needs internet and Node 22.19 or newer).
// Run it alone: other work on the computer lowers the performance score.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { browserPath, edgeFlag, withQuery } from './browser.mjs';
const [url, dir, name = 'lighthouse'] = process.argv.slice(2),
  VERSION = '13.9.1';
if (!dir) {
  console.log('node lighthouse.mjs <url> <out-folder> [name]');
  process.exit(1);
}
if (/["'`$&|<>^%!;()\s]/.test(url + name)) {
  console.log('Use a plain address and name, without quotes, spaces or signs such as & and %.');
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
const json = path.join(dir, `${name}.report.json`);
fs.rmSync(json, { force: true }); // so an old report is never read as a new one
// run from the output folder, so a folder name with spaces never reaches the command line
const r = spawnSync(
  `npx --yes lighthouse@${VERSION} "${withQuery(url, { motion: 'full' })}" --quiet --output=json --output=html --output-path=./${name} --chrome-flags="${['--headless=new', ...edgeFlag()].join(' ')}"`,
  {
    shell: true,
    cwd: dir,
    encoding: 'utf8',
    timeout: 240000,
    env: { ...process.env, CHROME_PATH: browserPath() },
  },
);
if (!fs.existsSync(json)) {
  console.log('FAIL Lighthouse did not finish.\n' + (r.stderr || r.error?.message || '').slice(-900));
  process.exit(1);
}
const R = JSON.parse(fs.readFileSync(json, 'utf8')),
  aim = { performance: 85, accessibility: 95, 'best-practices': 100, seo: 0 };
let ok = true;
if (R.runtimeError) {
  console.log('FAIL', R.runtimeError.message);
  process.exit(1);
}
for (const [k, min] of Object.entries(aim)) {
  const c = R.categories[k],
    s = Math.round((c?.score || 0) * 100);
  if (s < min) ok = false;
  console.log(s < min ? 'FAIL' : 'PASS', k, s, min ? `(aim ${min})` : '(noindex lowers this on purpose)');
  if (s < 100)
    for (const a of c.auditRefs) {
      const x = R.audits[a.id];
      if (a.weight && x.score !== null && x.score < 0.9) console.log('   ', x.title, x.displayValue || '');
    }
}
console.log(path.join(dir, `${name}.report.html`));
process.exit(ok ? 0 : 1);
