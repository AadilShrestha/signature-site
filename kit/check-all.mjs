// node check-all.mjs <url> <out-folder> <name> --scene "<selector>" --action "<selector>" --form "<selector>"
//      [--at 0,0.25,0.5,0.75,1] [--fill "#zip=55802"] [--done "<selector>"] [--full] [--only text,buttons,page,frames,scene,back] [--lighthouse] [--jobs 1]
// The usual set: about four minutes, in one shared browser. --full: every size and the way back up, about ten. --only: one part, after a fix.
// Ends with each fault once, what no check looked at, and one picture with every first screen.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open, wait } from './browser.mjs';
import { flags, sheet } from './page-tools.mjs';

const {
  args: [url, out, name],
  opt,
} = flags(process.argv.slice(2));
if (!name) {
  console.log(
    'node check-all.mjs <url> <out-folder> <name> [--scene "<selector>"] [--at 0,0.5,1] [--action "<selector>"] [--form "<selector>"] [--fill "#zip=55802"] [--done "<selector>"] [--lighthouse] [--jobs 1]',
  );
  process.exit(1);
}

// two runs at once slow each other down and spoil both results, so the second waits
const lock = path.join(os.tmpdir(), 'site-kit-check.lock');
const busyWith = () => {
  try {
    if (Date.now() - fs.statSync(lock).mtimeMs > 20 * 60000) return false; // left behind by a run that was cut off
    const pid = +fs.readFileSync(lock, 'utf8').split('\n')[0];
    process.kill(pid, 0);
    return pid !== process.pid;
  } catch {
    return false;
  }
};
for (let i = 0; i < 450 && busyWith(); i++) {
  if (i % 15 === 0) {
    let who = '';
    try {
      who = fs.readFileSync(lock, 'utf8').split('\n').slice(1).join(', started ').trim();
    } catch {
      /* it just finished */
    }
    console.log(
      `Waiting: another check is running on this computer${who ? ` (${who})` : ''}. ${i ? `${Math.round(i / 30)} min so far.` : 'It goes on by itself when that one is done.'}`,
    );
  }
  await wait(2000);
}
fs.writeFileSync(lock, `${process.pid}\n${name}, ${url}\n${new Date().toLocaleTimeString()}`);
process.on('exit', () => fs.rmSync(lock, { force: true }));

const pass = (keys) =>
  keys.flatMap((k) =>
    []
      .concat(opt[k] ?? [])
      .filter((v) => v !== true)
      .flatMap((v) => ['--' + k, String(v)]),
  );
const browser = await open(),
  jobs = [];

// a pinned scene nobody named is the likeliest thing to go unlooked at
const p = await browser.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p
  .goto(url + (url.includes('?') ? '&' : '?') + 'motion=full&once=0', { waitUntil: 'load' })
  .catch((e) => {
    console.log(`The page did not open: ${e.message}`);
    process.exit(1);
  });
await wait(1500);
const found = await p.evaluate(() => {
  const e =
    document.querySelector('.pin-spacer') ||
    [...document.querySelectorAll('body *')].find(
      (x) =>
        getComputedStyle(x).position === 'sticky' &&
        x.offsetHeight > innerHeight * 0.75 &&
        x.parentElement.offsetHeight > x.offsetHeight * 1.3,
    )?.parentElement;
  return e
    ? e.tagName.toLowerCase() +
        (e.id ? '#' + e.id : '') +
        [...e.classList]
          .filter((c) => !/^is-/.test(c))
          .map((c) => '.' + c)
          .join('')
    : '';
});
// layouts break just above and just below the widths where they switch, so those are checked too
const switches = await p.evaluate(() => {
  const out = new Set(),
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const read = (rules) => {
    for (const r of rules) {
      for (const m of (r.media?.mediaText || '').matchAll(/width\s*(?:<=|>=|<|>|:)\s*([\d.]+)(px|r?em)/g))
        out.add(Math.round(m[1] * (m[2] === 'px' ? 1 : 16)));
      if (r.cssRules) read(r.cssRules);
    }
  };
  for (const s of document.styleSheets)
    try {
      read(s.cssRules);
    } catch {
      /* from another site */
    }
  return [...out]
    .filter((w) => w >= 340 && w <= 1600)
    .sort((a, b) => a - b)
    .slice(0, 4);
});
await p.close();

// what runs. The usual set takes about four minutes; --full adds every size and the way back up, for the last round before a review
const full = !!opt.full,
  only = typeof opt.only === 'string' ? opt.only.split(',') : null,
  want = (kind) => !only || only.includes(kind);
const KINDS = ['buttons', 'page', 'frames', 'scene', 'text', 'back'];
if (only && only.some((k) => !KINDS.includes(k))) {
  console.log(`--only takes: ${KINDS.join(', ')}`);
  process.exit(1);
}
const SIZES = [
  '1440 900 full',
  '820 1180 full',
  '390 844 full',
  '360 740 full',
  '844 390 full',
  '1440 900 calm',
  '820 1180 calm',
  '390 844 calm',
  ...(full ? ['1366 650 full', '390 664 full', '360 640 calm'] : []),
];
const scene = opt.scene ? pass(['scene', 'at']) : null,
  TIME = {
    'check-clicks.mjs': full ? 60 : 30,
    'check-page.mjs': 34,
    'shoot.mjs': 13,
    'check-text.mjs': 12,
    'check-back.mjs': 120,
  };
if (want('buttons')) jobs.push(['check-clicks.mjs', url, ...pass(['action']), ...(full ? [] : ['--quick'])]);
if (want('page') || want('form'))
  jobs.push(['check-page.mjs', url, '--out', out, ...pass(['scene', 'action', 'form', 'fill', 'done'])]);
if (want('frames')) for (const s of SIZES) jobs.push(['shoot.mjs', url, out, name, ...s.split(' ')]);
if (scene)
  for (const [w, h] of [
    [1440, 900],
    [820, 1180],
    [390, 844],
    ...(full
      ? [
          [1366, 650],
          [390, 664],
        ]
      : []),
  ]) {
    if (want('scene')) jobs.push(['shoot.mjs', url, out, name, String(w), String(h), 'full', ...scene]);
    // the list of words through the scene is the same at every size, so it is made once
    if (want('text'))
      jobs.push([
        'check-text.mjs',
        url,
        String(w),
        String(h),
        ...scene,
        ...(w === 1440 ? [] : ['--no-words']),
      ]);
  }
if (want('text'))
  for (const w of new Set([
    1440,
    820,
    390,
    360,
    ...(full ? [1024, ...switches.flatMap((w) => [w, w + 1])] : []),
  ]))
    jobs.push(['check-text.mjs', url, String(w)]);
if (scene && (full || (only && want('back'))))
  jobs.push(['check-back.mjs', url, '--scene', String(opt.scene), '--quick', '--out', out]);
const seconds = jobs.reduce((t, j) => t + (TIME[j[0]] || 10), 0);
console.log(
  `${jobs.length} checks, one after another: about ${Math.max(1, Math.round(seconds / 60))} minute${seconds > 90 ? 's' : ''}. After a fix, run only its part again: --only ${KINDS.join('|')}`,
);

const run = ([file, ...a]) =>
  new Promise((done) => {
    let text = '';
    const c = spawn(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), ...a], {
      env: { ...process.env, KIT_BROWSER: file === 'lighthouse.mjs' ? '' : browser.wsEndpoint() },
    });
    for (const s of [c.stdout, c.stderr])
      s.on('data', (d) => {
        text += d;
      });
    c.on('close', (code) => {
      const what = a
        .filter((x) => !/^https?:|^--/.test(x) && x !== out && x !== name)
        .slice(0, 3)
        .join(' ');
      console.log(code ? text.trimEnd() : `PASS  ${file.replace('.mjs', '')} ${what}`); // the rest is in the full list
      done({ code, text, file });
    });
  });
fs.mkdirSync(out, { recursive: true });
const results = [],
  queue = [...jobs],
  lanes = Math.max(1, Math.min(4, +(opt.jobs || 1) || 1));
await Promise.all(
  Array.from({ length: lanes }, async () => {
    while (queue.length) results.push(await run(queue.shift()));
  }),
);

const firsts = SIZES.map((s) => {
  const [w, h, m] = s.split(' ');
  return path.join(out, '_frames', `${name}-${w}x${h}-${m}-00.jpg`);
}).filter((f) => fs.existsSync(f));
const first = path.join(out, `${name}-first-screens.jpg`);
if (firsts.length) await sheet(browser, first, firsts, true);
await browser.close();
if (opt.lighthouse) results.push(await run(['lighthouse.mjs', url, out, name]));

const bad = results.filter((r) => r.code),
  lines = results.flatMap((r) => r.text.split('\n'));
const report = path.join(out, `${name}-checks.txt`);
fs.writeFileSync(report, results.map((r) => r.text.trimEnd()).join('\n') + '\n');
console.log('\n' + '-'.repeat(60));
console.log(
  bad.length
    ? `${bad.length} of ${results.length} checks found something:`
    : `Nothing broken was found by ${results.length} checks. That is not the same as good, and not everything was looked at:`,
);
// the same fault at five sizes is one fault: say it once, with the sizes
const faults = new Map();
for (const r of bad) {
  const all = r.text.split('\n'),
    size = all.find((l) => /^FAIL/.test(l))?.match(/\d{3,4}(?:x\d{3,4})?/)?.[0] || '';
  for (const l of all) {
    if (!/^(FAIL|TIMEOUT|\w*Error| {3}(?!note| ))/.test(l) || /^FAIL (text|buttons|frames) /.test(l)) continue;
    const at = l.match(/^FAIL (\d+x\d+) /)?.[1] || size,
      plain = l
        .trim()
        .replace(/^FAIL (\d+x\d+ )?/, '')
        .replace(/^at [\d.]+: /, ''),
      key = plain.replace(/[\d.]+ to 1/, '').slice(0, 90);
    if (!faults.has(key)) faults.set(key, { plain, sizes: new Set() });
    if (at) faults.get(key).sizes.add(at);
  }
}
[...faults.values()].forEach((x) =>
  console.log(` - ${x.plain}${x.sizes.size ? `   [${[...x.sizes].join(', ')}]` : ''}`),
);
if (bad.length && !faults.size) bad.forEach((r) => console.log(r.text.slice(0, 300)));

const todo = [];
if (!opt.scene && found)
  todo.push(`The pinned scene. Nothing looked inside it. Run again with --scene "${found}"`);
if (!opt.action) todo.push('Whether the main action is on the first screen. Name it with --action');
for (const l of lines) if (/^NOTE .*NOT CHECKED/.test(l)) todo.push(l.replace(/^NOTE /, ''));
for (const l of new Set(lines.filter((l) => /things pass behind this text/.test(l))))
  todo.push('By eye: ' + l.replace(/^\s*note: /, ''));
if (opt.scene)
  todo.push(
    `Whether each caption is still true for as long as it shows. The list "words through the scene" is in ${name}-checks.txt`,
  );
if (opt.scene && full)
  todo.push(`The scene on a phone turned on its side: look at ${path.join(out, 'turned-phone.png')}`);
if (opt.scene) todo.push('Whether the scene looks finished: finished.mjs, then your own eyes');
if (!full && !only) todo.push('The in-between sizes: run once more with --full before a review');
if (opt.scene)
  todo.push(
    full
      ? 'Going back up after a reload, and on a tablet: check-back.mjs without --quick'
      : 'The way back up past the scene: check-back.mjs, or run this again with --full',
  );
for (const l of new Set(lines.filter((l) => /checked by eye, so not measured/.test(l))))
  todo.push(l.replace(/^\s*note: /, '').replace('marked', 'Marked'));
if (!opt.lighthouse) todo.push('Speed: lighthouse.mjs, on its own');
if (found) todo.push('Smoothness: frame-times.mjs, on its own');
todo.push('Safari, Firefox, a real phone, a screen reader');
console.log('\nNOT CHECKED, still yours to do:\n' + [...new Set(todo)].map((t) => ' - ' + t).join('\n'));
console.log(
  `\nLook at these now:\n - ${first}   every first screen, the still version included\n - the other sheets in ${out}\nFull list: ${report}`,
);
process.exit(bad.length ? 1 : 0);
