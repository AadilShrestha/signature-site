// node capture-refs.mjs <id> <url> <out-folder>
// node capture-refs.mjs --list <file> <out-folder>       a text file with "id url" on every line. One browser, one site after another
// Saves 5 desktop scroll frames, 4 phone frames, the h1 and the height of a site. For study only: never publish these.
// Closes cookie bars and pop-ups first and says what it hid. Waits for loading screens, and warns when a page still looks empty.
import fs from 'node:fs';
import path from 'node:path';
import { open, wait } from './browser.mjs';
import { flags, look } from './page-tools.mjs';

const { args, opt } = flags(process.argv.slice(2));
const list =
  typeof opt.list === 'string'
    ? fs
        .readFileSync(opt.list, 'utf8')
        .split('\n')
        .map((l) => l.trim().split(/\s+/))
        .filter((l) => l.length > 1 && !l[0].startsWith('#'))
    : [args.slice(0, 2)];
const dir = opt.list ? args[0] : args[2];
if (!dir || !list.length) {
  console.log(
    'node capture-refs.mjs <id> <url> <out-folder>\nnode capture-refs.mjs --list <file with "id url" lines> <out-folder>',
  );
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
const b = await open(['--disable-blink-features=AutomationControlled']);
const UA = {
  d: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  m: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
};

// a fixed layer goes only when it looks like a pop-up. Fixed pictures, films and 3D scenes are often the site itself, so they stay
const clear = (p) =>
  p
    .evaluate(() => {
      const gone = [],
        odd =
          /modal|popup|pop-up|cookie|consent|newsletter|onetrust|klaviyo|attentive|privy|gdpr|drawer|signup|dialog/i;
      document.querySelectorAll('body *').forEach((e) => {
        const s = getComputedStyle(e);
        if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden') return;
        const r = e.getBoundingClientRect();
        const area =
          (Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) *
            Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0))) /
          (innerWidth * innerHeight);
        if (area < 0.06) return;
        const name = `${e.id} ${typeof e.className === 'string' ? e.className : ''}`;
        const popup =
          odd.test(name) ||
          e.matches('dialog, [role=dialog], [aria-modal=true], iframe') ||
          e.querySelector('[role=dialog], [aria-modal=true], input[type=email], iframe');
        if (!popup || e.querySelector('h1, main') || e.matches('main, header')) return;
        e.style.setProperty('display', 'none', 'important');
        gone.push(name.trim().slice(0, 40) || e.tagName.toLowerCase());
      });
      if (gone.length)
        [document.documentElement, document.body].forEach((e) =>
          e.style.setProperty('overflow', 'visible', 'important'),
        );
      return gone;
    })
    .catch(() => []);
const dialogOpen = (p) =>
  p
    .evaluate(() =>
      [...document.querySelectorAll('dialog[open], [role=dialog], [aria-modal=true]')].some((e) =>
        e.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
      ),
    )
    .catch(() => false);
const SHOT = { type: 'jpeg', quality: 65 };

async function capture(id, url, [k, w, h, n], ctx) {
  const p = await ctx.newPage(),
    hid = new Set(),
    empty = [];
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await p.setUserAgent(UA[k]);
  await p.setViewport({ width: w, height: h, isMobile: k === 'm', hasTouch: k === 'm' });
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await wait(4000);
  // a loading screen is nearly one color. Give it up to 12 seconds more
  for (let i = 0; i < 6 && (await look(b, await p.screenshot(SHOT))).same > 0.95; i++) await wait(2000);
  await wait(1500);
  await p
    .evaluate(() =>
      [...document.querySelectorAll('button,a')]
        .filter((e) =>
          /^(accept( all)?( cookies)?|allow all( cookies)?|got it|ok|reject all|decline|i agree)$/i.test(
            (e.innerText || '').trim(),
          ),
        )
        .slice(0, 1)
        .forEach((e) => e.click()),
    )
    .catch(() => {});
  await wait(700);
  for (let i = 0; i < n; i++) {
    if (i) {
      if (k === 'd') {
        await p.mouse.move(w / 2, h / 2);
        for (let j = 0; j < 6; j++) {
          await p.mouse.wheel({ deltaY: h / 6.5 });
          await wait(90);
        }
      } else await p.evaluate((y) => scrollBy(0, y), h * 0.9);
      await wait(900);
    }
    if (await dialogOpen(p)) {
      await p.keyboard.press('Escape').catch(() => {});
      await wait(900);
    }
    (await clear(p)).forEach((x) => hid.add(x));
    const f = path.join(dir, `${id}-${k}${i}.jpg`),
      pic = await p.screenshot(SHOT);
    fs.writeFileSync(f, pic);
    if ((await look(b, pic)).same > 0.95) empty.push(path.basename(f));
  }
  const facts = await p.evaluate(() => ({
    title: document.title,
    h1: document.querySelector('h1')?.innerText.slice(0, 80),
    height: document.documentElement.scrollHeight,
    words: document.body.innerText.trim().split(/\s+/).length,
  }));
  if (k === 'd') console.log(id, JSON.stringify(facts));
  if (hid.size) console.log(id, k, 'hid pop-ups:', [...hid].join(' | '));
  if (empty.length)
    console.log(
      id,
      k,
      'WARNING: nearly one color, a loading screen or a page that did not draw. Look at the live site instead:',
      empty.join(', '),
    );
  if (k === 'd' && facts.words < 60 && facts.height < h * 1.3)
    console.log(id, k, 'WARNING: a very short page. Is it parked, blocked or moved?');
  await p.close();
}
for (const [id, url] of list) {
  for (const kind of [
    ['d', 1440, 900, 5],
    ['m', 390, 844, 4],
  ]) {
    const ctx = await b.createBrowserContext();
    let stop;
    const late = new Promise((_, no) => {
      stop = setTimeout(() => no(new Error('took longer than 60 seconds')), 60000);
    });
    try {
      await Promise.race([capture(id, url, kind, ctx), late]);
    } catch (e) {
      console.log(id, kind[0], 'FAILED', e.message.slice(0, 120));
      process.exitCode = 1;
    }
    clearTimeout(stop);
    await ctx.close().catch(() => {});
  }
}
await b.close();
process.exit();
