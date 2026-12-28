// Shared by the other scripts in this folder. Not run on its own.
import fs from 'node:fs';
import { wait } from './browser.mjs';

// waits until the page has stopped scrolling, and no longer than it takes
export async function stopped(page, max = 1800) {
  let y = -1, same = 0;
  for (let t = 0; t < max && same < 3; t += 60) {
    await wait(60);
    const now = await page.evaluate(() => scrollY);
    same = now === y ? same + 1 : 0;
    y = now;
  }
}

// splits "a b --scene .x --at 0,1" into { args: [a, b], opt: { scene: '.x', at: '0,1' } }. A flag used twice becomes a list.
export function flags(argv) {
  const args = [],
    opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) {
      args.push(argv[i]);
      continue;
    }
    const k = argv[i].slice(2),
      v = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
    opt[k] = k in opt ? [].concat(opt[k], v) : v;
  }
  return { args, opt };
}
export const points = (at) =>
  String(at || '0,0.2,0.4,0.6,0.8,1')
    .split(',')
    .map(Number);

// scrolls to a point between 0 (the pinned scene starts) and 1 (it lets go). Returns how far the scene travels, in pixels.
export async function sceneTo(page, selector, q) {
  const travel = await page.evaluate(
    (selector, q) => {
      const el = document.querySelector(selector);
      if (!el) return -1;
      document.documentElement.style.scrollBehavior = 'auto';
      const box = el.closest('.pin-spacer') || el,
        r = box.getBoundingClientRect(),
        far = Math.max(0, r.height - innerHeight);
      scrollTo(0, r.top + scrollY + q * far);
      return Math.round(far);
    },
    selector,
    q,
  );
  if (travel < 0) throw new Error(`Nothing on the page matches ${selector}`);
  await wait(1300); // scenes that ease after the scroll need a moment to settle
  await sceneRuns(page);
  return travel;
}
// a scene that broke shows its still version, which looks like "not pinned" or "no scene here". Say what really happened
// (a 3D scene also needs a moment to prepare, longer on a busy computer, so this waits until it runs or gives up)
export async function sceneRuns(page) {
  await page
    .waitForFunction(
      () =>
        !window.ScrollScene ||
        !document.documentElement.classList.contains('full') ||
        document.querySelector('.is-live, .is-still, [data-scene-error]'),
      { timeout: 8000, polling: 100 },
    )
    .catch(() => {});
  const why = await page.evaluate(() => document.querySelector('[data-scene-error]')?.dataset.sceneError);
  if (!why) return;
  console.log(`FAIL the scene failed to start: ${why}\n     The browser's console shows the line in your code. The page shows its still version until this is fixed.`);
  process.exit(1);
}

// waits until every picture on screen has loaded, up to 3 seconds
export const picturesIn = (page) =>
  page
    .evaluate(() =>
      Promise.race([
        Promise.all(
          [...document.images]
            .filter((i) => {
              const r = i.getBoundingClientRect();
              return r.width && r.bottom > 0 && r.top < innerHeight && !i.complete;
            })
            .map(
              (i) =>
                new Promise((d) => {
                  i.addEventListener('load', d);
                  i.addEventListener('error', d);
                }),
            ),
        ),
        new Promise((d) => setTimeout(d, 3000)),
      ]),
    )
    .catch(() => {});

// words split across two lines inside themselves ("Wednesda / y")
export const brokenWords = (page) =>
  page.evaluate(() => {
    const out = new Set(),
      walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode,
        e = n.parentElement;
      if (
        e.closest('script, style, noscript, pre, code') ||
        !e.checkVisibility() ||
        getComputedStyle(e).hyphens === 'auto'
      )
        continue;
      for (const m of n.nodeValue.matchAll(/[\p{L}\p{N}'’]{2,}/gu)) {
        if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/.test(m[0])) continue; // scripts that may break anywhere
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const b = [...r.getClientRects()].filter((x) => x.width > 0.5);
        if (b.length > 1 && b[b.length - 1].top - b[0].top > b[0].height * 0.6) out.add(m[0]);
      }
    }
    return [...out];
  });

// how wide the page really is. On a phone the window grows with the page, so comparing the two would never show a fault
export const tooWide = (page, w) =>
  page.evaluate((w) => Math.max(document.documentElement.scrollWidth, innerWidth) - w, w);

// pictures that loaded but show one flat color
export const blankPictures = (page) =>
  page.evaluate(async () => {
    const out = [];
    for (const i of document.images) {
      if (!i.naturalWidth || !i.checkVisibility() || i.getBoundingClientRect().width < 60) continue;
      const c = document.createElement('canvas');
      c.width = c.height = 24;
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0, 24, 24);
      let d;
      try {
        d = x.getImageData(0, 0, 24, 24).data;
      } catch {
        continue;
      } // from another site: not ours to read
      let spread = 0;
      for (let k = 0; k < 4; k++) {
        let lo = 255,
          hi = 0;
        for (let n = k; n < d.length; n += 4) {
          lo = Math.min(lo, d[n]);
          hi = Math.max(hi, d[n]);
        }
        spread = Math.max(spread, hi - lo);
      }
      if (spread < 6) out.push((i.currentSrc || i.src).split('/').pop().slice(0, 40));
    }
    return out;
  });

// how much of a screenshot is one color, from 0 to 1, and the picture made tiny, to compare two of them
export async function look(browser, buffer) {
  const p = await browser.newPage();
  const r = await p.evaluate(
    async (s) => {
      const i = new Image();
      i.src = s;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 40;
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0, 64, 40);
      const d = x.getImageData(0, 0, 64, 40).data,
        seen = {};
      let most = 0;
      for (let k = 0; k < d.length; k += 4) {
        const id = [d[k] >> 3, d[k + 1] >> 3, d[k + 2] >> 3].join();
        most = Math.max(most, (seen[id] = (seen[id] || 0) + 1));
      }
      return { same: most / (64 * 40) };
    },
    'data:image/jpeg;base64,' + Buffer.from(buffer).toString('base64'),
  );
  await p.close();
  return r;
}

// Text against what is really behind it: the page is photographed without its letters, and each piece of text is
// compared with the dots under it. This sees canvases and pictures, which reading the CSS can't.
// inside: only text in this element. Returns [{ text, ratio, need, busy }] for text that is hard to read or has things behind it
export async function readable(page, inside = '') {
  const items = await page.evaluate((inside) => {
    const out = [],
      box = (inside && document.querySelector(inside)) || document.body,
      walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    cx.canvas.width = cx.canvas.height = 1;
    const paint = (c) => {
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = c;
      cx.fillRect(0, 0, 1, 1);
      return [...cx.getImageData(0, 0, 1, 1).data];
    };
    // hidden for the eye and kept for screen readers: one pixel big, or clipped away
    const forReadersOnly = (e) => {
      for (let x = e; x && x !== document.body; x = x.parentElement) {
        const s = getComputedStyle(x),
          r = x.getBoundingClientRect();
        if (
          /^rect\(0px,? 0px,? 0px,? 0px\)|^rect\(1px,? 1px,? 1px,? 1px\)/.test(s.clip) &&
          /absolute|fixed/.test(s.position)
        )
          return true;
        if (s.clipPath !== 'none') return true; // cut away, or being uncovered: what shows can't be told from the outside
        if ((r.width <= 2 || r.height <= 2) && /hidden|clip/.test(s.overflowX + s.overflowY)) return true;
      }
      return false;
    };
    // fixed and sticky strips and buttons. A whole pinned stage is not one: it is the ground itself
    const bars = [...document.body.querySelectorAll('*')]
      .filter(
        (x) =>
          /fixed|sticky/.test(getComputedStyle(x).position) &&
          x.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
      )
      .map((x) => ({ e: x, r: x.getBoundingClientRect() }))
      .filter((b) => b.r.height > 0 && b.r.height < innerHeight * 0.5);
    while (walk.nextNode()) {
      const n = walk.currentNode,
        e = n.parentElement;
      if (
        !n.nodeValue.trim() ||
        e.closest('script, style, noscript, svg, :disabled, option') ||
        !e.checkVisibility({ visibilityProperty: true }) ||
        forReadersOnly(e)
      )
        continue;
      const marked = e.closest('[data-by-eye]'); // the page says: this one was looked at, on purpose
      if (marked) {
        out.push({ byEye: true, text: marked.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) });
        continue;
      }
      const s = getComputedStyle(e);
      let see = 1;
      for (let x = e; x; x = x.parentElement) see *= +getComputedStyle(x).opacity;
      if (see < 0.9 || /text/.test(s.backgroundClip)) continue; // on its way in or out, or filled with a picture
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 4 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth)
          continue;
        // half under a fixed header or bar: the header is behind it on the photo, not its real ground.
        // The next step down the page has it in the open
        const under = bars.some(
          (b) =>
            !b.e.contains(e) &&
            b.r.left < r.right &&
            b.r.right > r.left &&
            b.r.top < r.bottom &&
            b.r.bottom > r.top,
        );
        if (under) continue;
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (top && !e.contains(top) && !top.contains(e) && top.closest('dialog')) continue;
        const size = parseFloat(s.fontSize),
          big = size >= 24 || (size >= 18.6 && +s.fontWeight >= 700);
        out.push({
          text: n.nodeValue.trim().slice(0, 40),
          color: paint(s.color),
          need: big ? 3 : 4.5,
          x: r.x,
          y: r.y + r.height * 0.14,
          w: r.width,
          h: r.height * 0.7,
        });
      }
    }
    return out;
  }, inside);
  const byEye = items.filter((t) => t.byEye),
    measured = items.filter((t) => !t.byEye);
  if (!measured.length) return byEye;
  const bare = await page.addStyleTag({
    content:
      '*, *::before, *::after { transition: none !important; color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; caret-color: transparent !important }',
  });
  await wait(120);
  const shot = await page.screenshot({ type: 'png' }),
    width = page.viewport().width;
  await bare.evaluate((e) => e.remove());
  const p = await page.browserContext().newPage();
  const bad = await p.evaluate(
    async (s, items, width) => {
      const i = new Image();
      i.src = s;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = i.naturalWidth;
      c.height = i.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }),
        k = i.naturalWidth / width;
      x.drawImage(i, 0, 0);
      const lum = (r, g, b) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const out = [];
      for (const t of items) {
        const w = Math.max(1, Math.round(t.w * k)),
          h = Math.max(1, Math.round(t.h * k)),
          d = x.getImageData(Math.round(t.x * k), Math.round(t.y * k), w, h).data;
        const a = t.color[3] / 255,
          ratios = [],
          lums = [],
          gap = 4 * Math.max(1, Math.floor((w * h) / 3000));
        for (let n = 0; n < d.length; n += gap) {
          const back = lum(d[n], d[n + 1], d[n + 2]),
            ink = lum(...[0, 1, 2].map((q) => t.color[q] * a + d[n + q] * (1 - a)));
          ratios.push((Math.max(back, ink) + 0.05) / (Math.min(back, ink) + 0.05));
          lums.push(back);
        }
        ratios.sort((p, q) => p - q);
        lums.sort((p, q) => p - q);
        const at = (l, q) => l[Math.floor((l.length - 1) * q)];
        out.push({
          text: t.text,
          need: t.need,
          ratio: +at(ratios, 0.05).toFixed(1),
          busy: at(lums, 0.95) - at(lums, 0.05) > 0.22,
        });
      }
      return out;
    },
    'data:image/png;base64,' + Buffer.from(shot).toString('base64'),
    measured,
    width,
  );
  await p.close();
  return [...byEye, ...bad.filter((t) => t.ratio < t.need || t.busy)];
}

// how much of one screenshot looks different in another, from 0 to 1. Small shifts in shading don't count
export async function unlike(browser, one, two) {
  const p = await browser.newPage();
  const r = await p.evaluate(
    async (list) => {
      const [a, b] = await Promise.all(
        list.map(async (s) => {
          const i = new Image();
          i.src = s;
          await i.decode();
          const c = document.createElement('canvas');
          c.width = 160;
          c.height = Math.round((160 * i.naturalHeight) / i.naturalWidth);
          const x = c.getContext('2d');
          x.drawImage(i, 0, 0, c.width, c.height);
          return x.getImageData(0, 0, c.width, c.height);
        }),
      );
      if (a.width !== b.width || a.height !== b.height) return 1;
      let off = 0;
      for (let k = 0; k < a.data.length; k += 4)
        if (Math.max(...[0, 1, 2].map((n) => Math.abs(a.data[k + n] - b.data[k + n]))) > 36) off++;
      return off / (a.width * a.height);
    },
    [one, two].map((x) => 'data:image/png;base64,' + Buffer.from(x).toString('base64')),
  );
  await p.close();
  return r;
}

// puts frames side by side in one picture, using the browser, so nothing else has to be installed
export async function sheet(browser, out, files, inRow) {
  const p = await browser.newPage(),
    src = files.map((f) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  await p.setContent(
    '<!doctype html><style>*{margin:0}body{background:#f0f;display:grid;gap:8px;width:max-content}img{display:block}</style>',
  );
  if (inRow) await p.addStyleTag({ content: 'body{display:flex;flex-wrap:wrap;max-width:2000px}' });
  const size = await p.evaluate(
    async (src, inRow) => {
      const list = src.map((s) => {
        const i = new Image();
        i.src = s;
        return i;
      });
      await Promise.all(list.map((i) => i.decode()));
      const big = list[0].naturalWidth > list[0].naturalHeight;
      document.body.style.gridTemplateColumns = `repeat(${Math.min(list.length, big ? 3 : 6)}, auto)`;
      list.forEach((i) => {
        if (list.length === 1)
          i.style.width = Math.min(1600, i.naturalWidth) + 'px'; // one picture stays readable
        else if (inRow) i.style.height = '460px';
        else i.style.width = (big ? 640 : 300) + 'px';
        document.body.append(i);
      });
      return { width: document.body.offsetWidth, height: document.body.offsetHeight };
    },
    src,
    inRow,
  );
  await p.setViewport({ width: size.width, height: Math.min(size.height, 16000) });
  await p.screenshot({ path: out, type: 'jpeg', quality: 80 });
  await p.close();
}

// true when a frame is one flat color, which usually means the page had not drawn yet
export async function isFlat(browser, buffer) {
  const p = await browser.newPage();
  const spread = await p.evaluate(
    async (s) => {
      const i = new Image();
      i.src = s;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 48;
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data;
      let lo = 255,
        hi = 0;
      for (let k = 0; k < d.length; k += 4) {
        const v = (d[k] + d[k + 1] + d[k + 2]) / 3;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      return hi - lo;
    },
    'data:image/jpeg;base64,' + Buffer.from(buffer).toString('base64'),
  );
  await p.close();
  return spread < 8;
}
