// node finished.mjs <url> --scene "<selector>" --out <folder> [--at 0,0.5,1] [--phone]
// Does the scene look finished? Photographs it without its words, measures what makes a picture look rich or bare, and puts
// your frames above frames of finished scenes. A quiet frame here and there is fine, so only the best of your frames counts. The numbers only point: decide by looking at the sheet.
// It also measures the payoff, what the visitor scrolled for, in the last frame at three sizes: is it large, whole and uncovered?
// Mark it: payoff: true on those objects (payoff: 'print' when it is the writing), or data-payoff on an element of the page.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, points, sceneTo, sheet } from './page-tools.mjs';

const {
  args: [url],
  opt,
} = flags(process.argv.slice(2));
if (!url || typeof opt.scene !== 'string') {
  console.log('node finished.mjs <url> --scene "<selector>" --out <folder> [--at 0,0.5,1] [--phone]');
  process.exit(1);
}
limit(300000);
const out = typeof opt.out === 'string' ? opt.out : path.join(os.tmpdir(), 'finished-check'),
  w = opt.phone ? 390 : 1440,
  h = opt.phone ? 844 : 900;
fs.mkdirSync(out, { recursive: true });
const b = await open(),
  p = await b.newPage();
await p.setViewport({ width: w, height: h, isMobile: w < 700, hasTouch: w < 700 });
await p.goto(withQuery(url, { motion: 'full', bare: 1, once: 0 }), { waitUntil: 'load' });
await wait(2500);

// what a frame is made of. Words, buttons and bars are hidden, so only the scene counts
const measure = async (shot) => {
  const q = await b.newPage();
  const r = await q.evaluate(
    async (s) => {
      const i = new Image();
      i.src = s;
      await i.decode();
      const W = 720,
        H = Math.round((720 * i.naturalHeight) / i.naturalWidth),
        c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0, W, H);
      const d = x.getImageData(0, 0, W, H).data,
        n = W * H,
        seen = {},
        light = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const o = k * 4,
          id = (d[o] >> 4) * 256 + (d[o + 1] >> 4) * 16 + (d[o + 2] >> 4);
        seen[id] = (seen[id] || 0) + 1;
        light[k] = 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2];
      }
      const top = +Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0],
        g = [(top >> 8) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8];
      let same = 0,
        fine = 0,
        busy = 0;
      const hues = new Array(12).fill(0);
      for (let k = 0; k < n; k++) {
        const o = k * 4,
          far = Math.hypot(d[o] - g[0], d[o + 1] - g[1], d[o + 2] - g[2]);
        if (far < 26) same++;
        const max = Math.max(d[o], d[o + 1], d[o + 2]),
          min = Math.min(d[o], d[o + 1], d[o + 2]);
        if (max > 40 && (max - min) / max > 0.2) {
          const v = max - min,
            hue =
              max === d[o]
                ? ((d[o + 1] - d[o + 2]) / v + 6) % 6
                : max === d[o + 1]
                  ? (d[o + 2] - d[o]) / v + 2
                  : (d[o] - d[o + 1]) / v + 4;
          hues[Math.floor(hue * 2) % 12]++;
        }
        if (k % W < W - 1 && k < n - W) {
          const e = Math.abs(light[k] - light[k + 1]) + Math.abs(light[k] - light[k + W]);
          if (far >= 26) {
            busy++;
            fine += Math.min(60, e);
          }
        }
      }
      const sorted = [...light].sort((a, b) => a - b),
        at = (q) => sorted[Math.floor((n - 1) * q)];
      return {
        filled: 1 - same / n,
        detail: fine / Math.max(1, busy),
        range: (at(0.98) - at(0.02)) / 255,
        colors: hues.filter((v) => v > n * 0.012).length,
        ground: (0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2]) / 255,
      };
    },
    'data:image/png;base64,' + Buffer.from(shot).toString('base64'),
  );
  await q.close();
  return r;
};
const WORDS_OFF =
  'body *{color:transparent!important;-webkit-text-fill-color:transparent!important;border-color:transparent!important;box-shadow:none!important;transition:none!important} header,nav,a,button,input,label{opacity:0!important} [data-from]{background:none!important}';
const ONLY_SCENE = 'body *{visibility:hidden!important} canvas[data-show]{visibility:visible!important}';
const files = [],
  rows = [];
for (const at of points(opt.at || '0,0.5,1')) {
  await sceneTo(p, opt.scene, at);
  await wait(500);
  const f = path.join(out, `yours-${String(at).replace('.', '_')}.jpg`);
  await p.screenshot({ path: f, type: 'jpeg', quality: 88 });
  files.push(f);
  const bare = await p.addStyleTag({
    content: WORDS_OFF,
  });
  await wait(150);
  rows.push([at, await measure(await p.screenshot({ type: 'png' }))]);
  await bare.evaluate((e) => e.remove());
}
const T = { filled: 0.3, detail: 6, range: 0.45, colors: 2 },
  most = (k) => Math.max(...rows.map((r) => r[1][k])),
  notes = [];
console.log('place   filled   fine detail   light to dark   colors   ground');
for (const [at, m] of rows)
  console.log(
    `${String(at).padEnd(6)}  ${String(Math.round(m.filled * 100) + '%').padEnd(7)}  ${m.detail.toFixed(1).padEnd(12)}  ${String(Math.round(m.range * 100) + '%').padEnd(14)}  ${String(m.colors).padEnd(7)}  ${Math.round(m.ground * 100)}%`,
  );
if (most('filled') < T.filled)
  notes.push(
    'Much of the picture is bare ground. Come closer, let the subject run off an edge, or give it a table, a wall or neighbors.',
  );
if (most('detail') < T.detail)
  notes.push(
    'Big areas have nothing on them. Give everything a material, then add small true things: stitches, nails, labels, wear.',
  );
if (most('range') < T.range)
  notes.push(
    'The picture has little light and dark. Lower the light, or add something nearly black and something nearly white.',
  );
if (most('colors') < T.colors)
  notes.push('It is all one color family. Add one thing in a different color that really belongs there.');
if (most('ground') < 0.15)
  notes.push(
    'The ground is so dark that no shadow shows on it, so things seem to float. Lighten it, or put a lighter table under them.',
  );
console.log(
  notes.length
    ? '\nIt may look unfinished:\n - ' + notes.join('\n - ')
    : '\nThe numbers are in the range of finished scenes.',
);

// the payoff: once alone, for its whole size, and once in the finished picture with all its words, for what is left of it
const magenta = async (buffer) => {
  const q = await b.newPage();
  const r = await q.evaluate(async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    const c = document.createElement('canvas'),
      W = (c.width = i.naturalWidth),
      H = (c.height = i.naturalHeight),
      x = c.getContext('2d');
    x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;
    let n = 0,
      l = W,
      r = -1,
      t = H,
      u = -1;
    for (let k = 0; k < d.length; k += 4)
      if (d[k] > 215 && d[k + 1] < 60 && d[k + 2] > 215) {
        const X = (k / 4) % W,
          Y = Math.floor(k / 4 / W);
        n++;
        l = Math.min(l, X);
        r = Math.max(r, X);
        t = Math.min(t, Y);
        u = Math.max(u, Y);
      }
    return { n, l, r, t, u, W, H };
  }, 'data:image/png;base64,' + Buffer.from(buffer).toString('base64'));
  await q.close();
  return r;
};
const lastFrame = async (w, h, show) => {
  const q = await b.newPage();
  await q.setViewport({ width: w, height: h, isMobile: w < 1100, hasTouch: w < 1100 });
  await q.goto(withQuery(url, { motion: 'full', bare: 1, once: 0, ...(show ? { show } : {}) }), { waitUntil: 'load' });
  await wait(1500);
  await sceneTo(q, opt.scene, 1);
  // a 3D scene can take seconds to start, longer with three pages at once: wait for it, not for a fixed time
  if (show)
    await q
      .waitForFunction(
        (s) => {
          const box = document.querySelector(s);
          return !box || box.querySelector('canvas[data-show]') || box.matches('.is-still') || box.querySelector('[data-payoff]');
        },
        { timeout: 20000, polling: 200 },
        opt.scene,
      )
      .catch(() => {});
  return q;
};
const payoff = async (w, h) => {
  const alone = await lastFrame(w, h, 'payoff-only');
  const marks = await alone.evaluate((s) => {
    const box = document.querySelector(s),
      drawn = Math.max(-1, ...[...box.querySelectorAll('canvas[data-show]')].map((c) => +c.dataset.show)),
      started = drawn >= 0 || box.matches('.is-live') || !box.querySelector('canvas');
    const parts = [...box.querySelectorAll('[data-payoff]')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect());
    if (drawn > 0 || !parts.length) return { drawn, started };
    const l = Math.min(...parts.map((r) => r.left)),
      r = Math.max(...parts.map((r) => r.right)),
      t = Math.min(...parts.map((r) => r.top)),
      u = Math.max(...parts.map((r) => r.bottom));
    let all = 0,
      free = 0;
    for (const p of parts)
      for (let a = 0.05; a < 1; a += 0.1)
        for (let c = 0.05; c < 1; c += 0.1) {
          all++;
          const e = document.elementFromPoint(p.left + p.width * a, p.top + p.height * c);
          if (e && (e.closest('[data-payoff]') || e.contains(document.querySelector(s + ' [data-payoff]')))) free++;
        }
    return { drawn, box: { l, r, t, u, W: innerWidth, H: innerHeight }, left: free / all };
  }, opt.scene);
  let m = marks.box,
    left = marks.left;
  if (marks.drawn > 0) {
    await alone.addStyleTag({ content: ONLY_SCENE });
    await wait(150);
    m = await magenta(await alone.screenshot({ type: 'png' }));
    const whole = await lastFrame(w, h, 'payoff'),
      seen = await magenta(await whole.screenshot({ type: 'png' }));
    await whole.close();
    left = m.n ? seen.n / m.n : 0;
  }
  await alone.close();
  if (!m && !marks.started)
    return { ok: false, text: `NOT MEASURED ${w}x${h}: the scene had not started after 20 seconds. Run this alone; if it still happens, the console says why` };
  if (!m) return null;
  const size = `${w}x${h}`,
    wide = (m.r - m.l) / m.W,
    high = (m.u - m.t) / m.H,
    wrong = [];
  if (m.r < 0) return { ok: false, text: `FAIL ${size} the payoff is not in the picture at all` };
  const cut = [m.l <= 1 && 'left', m.r >= m.W - 2 && 'right', m.t <= 1 && 'top', m.u >= m.H - 2 && 'bottom'].filter(Boolean);
  if (cut.length) wrong.push(`it runs out of the picture: ${cut.join(', ')}`);
  if (left < 0.97) wrong.push(`${Math.round((1 - left) * 100)}% of it is covered`);
  if (h > w ? wide < 0.55 && high < 0.35 : wide < 0.35 && high < 0.45) wrong.push('it is small');
  return { ok: !wrong.length, text: `${wrong.length ? 'FAIL' : 'PASS'} ${size} payoff ${Math.round(wide * 100)}% of the width, ${Math.round(high * 100)}% of the height${wrong.length ? ': ' + wrong.join('; ') : ', whole and uncovered'}` };
};
console.log('\nThe payoff in the last frame:');
const pays = [];
// one size after another: three 3D pages at once can starve each other
const sized = [];
for (const [w, h] of [[1440, 900], [820, 1180], [390, 844]]) sized.push(await payoff(w, h));
for (const r of sized) {
  if (!r) {
    console.log("NOT MEASURED, nothing is marked. Put payoff: true on what the visitor scrolled for, or data-payoff on its element. Without that, look at the last frame at every size yourself.");
    break;
  }
  pays.push(r);
  console.log(r.text);
}
// the subject as a flat black shape: it has to be recognizable like this
const flat = await lastFrame(1440, 900, 'outline');
if (await flat.evaluate((s) => !!document.querySelector(s).querySelector('canvas[data-show]'), opt.scene)) {
  await flat.addStyleTag({ content: ONLY_SCENE });
  await wait(150);
  const f = path.join(out, 'yours-outline.jpg');
  await flat.screenshot({ path: f, type: 'jpeg', quality: 88 });
  files.push(f);
}
await flat.close();
const good = fileURLToPath(new URL('../skills/signature-site/references/finished/', import.meta.url));
const examples = fs.existsSync(good)
  ? fs
      .readdirSync(good)
      .filter((f) => f.endsWith('.jpg'))
      .sort()
      .map((f) => good + f)
  : [];
const side = path.join(out, 'beside-finished-scenes.jpg');
await sheet(b, side, [...files, ...examples], true);
await b.close();
console.log(
  `\nLook at ${side}: yours first, then the finished scenes you keep in references/finished/, if any. Go through the questions in references/good-looking.md.`,
);
process.exit(pays.some((x) => !x.ok) ? 1 : 0);
