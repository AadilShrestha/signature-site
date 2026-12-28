// node check-states.mjs <url> --scene "<selector>" [--size 390x844] [--out <folder>]
// Real people move the mouse and scroll while a page loads, and graphics chips drop out. This looks at the scene in those states:
// moving during loading, chip lost at the start, in the middle and when finished, no 3D at all, and a window made narrower.
// Fails when the scene is empty: one flat color once words and buttons are taken away. Then look at the sheet yourself.
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, look, picturesIn, sheet } from './page-tools.mjs';
import fs from 'node:fs';
import path from 'node:path';

const { args: [url], opt } = flags(process.argv.slice(2));
if (!url || typeof opt.scene !== 'string') {
  console.log('node check-states.mjs <url> --scene "<selector>" [--size 390x844] [--out <folder>]');
  process.exit(1);
}
limit(240000);
const b = await open(), sel = opt.scene, out = typeof opt.out === 'string' ? opt.out : '';
const sizes = typeof opt.size === 'string' ? [opt.size.split('x').map(Number)] : [[1440, 900], [390, 844]];
if (out) fs.mkdirSync(out, { recursive: true });
const files = [];
let failed = false;

// keeps a hand on every 3D canvas the page makes, or refuses to give it one
const hook = (none) => {
  const real = HTMLCanvasElement.prototype.getContext, list = (window.__chips = []);
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (!/webgl|webgpu/.test(kind)) return real.call(this, kind, ...rest);
    if (none) return null;
    const c = real.call(this, kind, ...rest);
    if (c && !list.some((x) => x.c === c)) list.push({ c, off: c.getExtension("WEBGL_lose_context") });
    return c;
  };
};
const lose = (p) => p.evaluate(() => {
  // kept, because a browser hands out this handle only while the chip is there
  for (const x of window.__chips) x.off?.loseContext();
  return window.__chips.length;
});
const to = (p, q) => p.evaluate((sel, q) => {
  const e = document.querySelector(sel);
  if (!e) throw new Error(`Nothing on the page matches ${sel}`);
  document.documentElement.style.scrollBehavior = 'auto';
  const r = e.getBoundingClientRect();
  scrollTo(0, r.top + scrollY + q * Math.max(0, r.height - innerHeight));
}, sel, q);

async function visit(size, name, run, none = false) {
  const [w, h] = size, touch = w < 700, c = await b.createBrowserContext(), p = await c.newPage(), errors = [];
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.evaluateOnNewDocument(hook, none);
  const go = (once = '') => p.goto(withQuery(url, { motion: 'full', ...(once && { once }) }), { waitUntil: name === 'moving while it loads' ? 'commit' : 'load' }).catch(() => p.goto(withQuery(url, { motion: 'full' }), { waitUntil: 'domcontentloaded' }));
  const note = await run(p, go, w, h);
  await wait(1500);
  await picturesIn(p);
  const jpeg = await p.screenshot({ type: 'jpeg', quality: 80 });
  if (out) {
    const f = path.join(out, `state-${w}-${name.replace(/\W+/g, '-')}.jpg`);
    fs.writeFileSync(f, jpeg);
    files.push(f);
  }
  await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important; color: transparent !important; text-shadow: none !important } header, nav, button, a, input, select, textarea { visibility: hidden !important }' });
  await wait(100);
  const { same } = await look(b, await p.screenshot({ type: 'jpeg', quality: 80 }));
  const empty = same > 0.97;
  if (empty || errors.length) failed = true;
  const skipped = note === 'no chip';
  console.log(empty || errors.length ? 'FAIL' : skipped ? 'NOTE' : 'PASS', `${w}x${h}`, name + (empty ? ': the scene is empty' : skipped ? ': no 3D canvas on this page, so nothing to lose' : ''));
  for (const e of new Set(errors)) console.log('     error on the page: ' + e.slice(0, 160));
  await c.close();
}

const chipAt = (q) => async (p, go) => {
  await go('0');
  await wait(3500);                                                 // let it prepare and draw first
  await to(p, q);
  await wait(1500);
  return (await lose(p)) ? '' : 'no chip';
};
const states = [
  ['moving while it loads', async (p, go, w, h) => {
    const loading = go();
    for (let i = 0; i < 40; i++) {
      await p.mouse.move((w * (i % 10)) / 10, (h * (i % 7)) / 7).catch(() => {});
      if (i % 4 === 3) await p.evaluate(() => scrollBy(0, 40)).catch(() => {});
      await wait(50);
    }
    await loading;
    await wait(2500);
    await to(p, 0.3);
  }],
  ['chip lost at the start', chipAt(0)],
  ['chip lost in the middle', chipAt(0.5)],
  ['chip lost at the end', chipAt(1)],
  ['no 3D at all', async (p, go) => { await go(); await wait(2500); await to(p, 0); }, true],
  ['made narrower in the middle', async (p, go, w, h) => {
    await go();
    await wait(3000);
    await to(p, 0.5);
    await wait(1000);
    await p.setViewport({ width: Math.round(w * 0.85), height: h, isMobile: w < 700, hasTouch: w < 700 });
  }],
];
const jobs = sizes.flatMap((s) => states.map(([name, run, none]) => () => visit(s, name, run, none)));
// two at a time: more would make the scenes late, and the answers wrong
await Promise.all([0, 1].map(async () => { for (let j; (j = jobs.shift());) await j(); }));
if (out) {
  const f = path.join(out, 'states.jpg');
  await sheet(b, f, files.sort(), true);
  console.log(`Look at ${f}: a state can be wrong without being empty.`);
}
await b.close();
process.exit(failed ? 1 : 0);
