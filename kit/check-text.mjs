// node check-text.mjs <url> <width> [height] [full|calm] [css selector to ignore] [--scene "<selector>" --at 0,0.25,0.5,1]
// Finds text that overlaps other text, runs off the side, is cut off, words broken in two, or buttons that wrap to two lines.
// Checks the page at rest, then with every <details> open. Text in fixed or sticky parts is compared inside that part, not with the page behind it.
// With --scene it checks the words inside one pinned scene at each point (0 = it starts, 1 = it lets go), with full motion.
// Letters that are hard to read on purpose, such as one drawn over a shape of its own color: put data-by-eye on them after
// looking at them yourself. They are then listed, not failed.
// It also photographs the page without its letters and compares each piece of text with what is really behind it, canvas and pictures included.
// Too little contrast is a FAIL. "Things behind it" is a note: readable by the numbers, so judge it by eye.
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, points, sceneTo, brokenWords, readable, tooWide } from './page-tools.mjs';
const { args, opt } = flags(process.argv.slice(2)),
  [url, W = '1440', H, given, skip = ''] = args,
  w = +W,
  mode = given || (opt.scene ? 'full' : 'calm');
if (!url || opt.scene === true) {
  console.log(
    'node check-text.mjs <url> <width> [height] [full|calm] [ignore] [--scene "<selector>" --at 0,0.25,0.5,1]',
  );
  process.exit(1);
}
limit(115000);
const b = await open(),
  p = await b.newPage();
await p.setViewport({
  width: w,
  height: +H || (w < 500 ? 664 : 900),
  isMobile: w < 1100,
  hasTouch: w < 1100,
});
await p.goto(withQuery(url, { motion: mode, bare: 1, once: 0 }), { waitUntil: 'load' });
await wait(1500);
const look = () =>
  p.evaluate(
    (skip, scene, W) => {
      const out = [],
        items = [],
        ignore =
          'script, style, noscript' + (scene ? '' : ', [aria-hidden=true]') + (skip ? `, ${skip}` : ''),
        inside = scene && document.querySelector(scene);
      const shown = (e) => {
        if (!e.checkVisibility()) return false;
        let see = 1;
        for (let n = e; n && n !== document.body; n = n.parentElement) {
          const s = getComputedStyle(n);
          see *= +s.opacity;
          if (
            s.display === 'none' ||
            s.visibility === 'hidden' ||
            see < 0.12 ||
            s.clipPath !== 'none' ||
            s.clip === 'rect(0px, 0px, 0px, 0px)' ||
            (n.offsetWidth <= 2 && n.offsetHeight <= 2 && /hidden|clip/.test(s.overflowX))
          )
            return false;
        }
        return true;
      };
      const layerOf = (e) => {
        for (let n = e; n && n !== document.body; n = n.parentElement)
          if (/fixed|sticky/.test(getComputedStyle(n).position)) return n;
        return null;
      };
      // where the letters themselves are. Some fonts, handwriting above all, have line boxes far taller than their letters
      const pencil = document.createElement('canvas').getContext('2d');
      const ink = (r, e, text) => {
        const c = getComputedStyle(e);
        pencil.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
        const m = pencil.measureText(text),
          box = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent,
          base = r.top + (r.height - box) / 2 + m.fontBoundingBoxAscent;
        return {
          left: r.left,
          right: r.right,
          height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
          top: base - m.actualBoundingBoxAscent,
          bottom: base + m.actualBoundingBoxDescent,
        };
      };
      const blockOf = (e) => {
        while (e !== document.body && /inline|contents/.test(getComputedStyle(e).display))
          e = e.parentElement;
        return e;
      };
      const walk = document.createTreeWalker(inside || document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const n = walk.currentNode,
          e = n.parentElement;
        if (!n.nodeValue.trim() || e.closest(ignore) || !shown(e)) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        const rects = [...r.getClientRects()].filter((x) => x.width > 1);
        if (rects.length)
          items.push({ t: n.nodeValue.trim().slice(0, 40), e, rects, layer: layerOf(e), block: blockOf(e) });
      }
      for (let i = 0; i < items.length; i++)
        for (let j = i + 1; j < items.length; j++) {
          if (items[i].layer !== items[j].layer || items[i].block === items[j].block) continue;
          for (let a of items[i].rects)
            for (let c of items[j].rects) {
              a = ink(a, items[i].e, items[i].t);
              c = ink(c, items[j].e, items[j].t);
              const x = Math.min(a.right, c.right) - Math.max(a.left, c.left),
                y = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
              if (x > 2 && y > Math.min(a.height, c.height) * 0.35)
                out.push(`overlap: "${items[i].t}" with "${items[j].t}"`);
            }
        }
      for (const it of items) {
        if (
          it.layer &&
          it.rects.every((r) => r.right <= 0 || r.left >= innerWidth || r.bottom <= 0 || r.top >= innerHeight)
        )
          continue; // a menu parked off screen
        const jump = it.e.closest('a, button'); // a skip link waits outside until the keyboard reaches it
        if (jump && /absolute|fixed/.test(getComputedStyle(jump).position) && it.rects.every((r) => r.right <= 0 || r.bottom + scrollY <= 0)) continue;
        if (it.rects.some((r) => r.left < -1 || r.right > W + 1)) out.push(`off the side: ${it.t}`);
        for (let n = it.e; n && n !== document.body; n = n.parentElement) {
          const s = getComputedStyle(n);
          if (!/hidden|clip/.test(s.overflowX + s.overflowY)) continue;
          const c = n.getBoundingClientRect();
          if (
            it.rects.some(
              (r) => r.right > c.right + 1 || r.left < c.left - 1 || r.top + r.height / 2 > c.bottom,
            )
          )
            out.push(`cut off: ${it.t}`);
        }
      }
      (inside || document).querySelectorAll('button, .btn, nav a').forEach((e) => {
        if (e.closest(ignore) || !shown(e) || e.children.length) return;
        const r = document.createRange();
        r.selectNodeContents(e);
        const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top / 6)));
        if (tops.size > 1) out.push(`button on two lines: ${e.textContent.trim()}`);
      });
      return { out: [...new Set(out)], count: items.length, layered: items.filter((i) => i.layer).length };
    },
    skip,
    opt.scene || '',
    w,
  );
const bad = new Set(),
  busy = new Set();
let count = 0,
  layered = 0,
  note = '';
const marked = new Set();
const passing = new Set();
const hard = async (where = '', q = null) => {
  for (const t of await readable(p, opt.scene || '')) {
    if (t.byEye) marked.add(`"${t.text}"`);
    else if (t.ratio < t.need) {
      const say = `${where}hard to read, ${t.ratio} to 1 where ${t.need} is needed: "${t.text}"`;
      // in a scene, words can be caught while something passes behind them. Only text that stays hard to read
      // a little before or after this point fails; a moment of it is a note
      if (q !== null && (await settledFine(t.text, q))) passing.add(say);
      else bad.add(say);
    } else busy.add(`${where}"${t.text}"`);
  }
};
const settledFine = async (text, q) => {
  let fine = false;
  for (const near of [q - 0.04, q + 0.04]) {
    if (near < 0 || near > 1 || fine) continue;
    await sceneTo(p, opt.scene, near);
    fine = !(await readable(p, opt.scene)).some((t) => t.text === text && !t.byEye && t.ratio < t.need);
  }
  await sceneTo(p, opt.scene, q);
  return fine;
};
const add = async (where = '') => {
  const r = await look();
  (await brokenWords(p)).forEach((x) => r.out.push(`word broken in two: ${x}`));
  r.out.forEach((x) => bad.add(where + x));
  count = Math.max(count, r.count);
  layered = Math.max(layered, r.layered);
};
if (opt.scene) {
  for (const q of points(opt.at)) {
    const far = await sceneTo(p, opt.scene, q);
    await add(`at ${q}: `);
    await hard(`at ${q}: `, q);
    if (!far) {
      note = 'the scene is not pinned at this size';
      break;
    }
  }
  // which words show when: read the list against the scene. A caption that stays too long can't be seen on a still
  const spans = [],
    last = new Map();
  for (let i = 0; i <= 40; i++) {
    await p.evaluate(
      ({ sel, q }) => {
        const e = document.querySelector(sel),
          box = e.closest('.pin-spacer') || e;
        scrollTo(
          0,
          box.getBoundingClientRect().top + scrollY + q * Math.max(0, box.offsetHeight - innerHeight),
        );
      },
      { sel: opt.scene, q: i / 40 },
    );
    await wait(i ? 420 : 1300);
    const now = await p.evaluate(
      (sel) =>
        [...document.querySelectorAll(`${sel} :is(h1, h2, h3, p, li, figcaption, [data-from])`)]
          .filter(
            (e) =>
              !e.querySelector('h1, h2, h3, p, li') &&
              e.innerText?.trim() &&
              e.checkVisibility({ visibilityProperty: true }) &&
              (() => {
                let v = 1;
                for (let x = e; x; x = x.parentElement) v *= +getComputedStyle(x).opacity;
                return v > 0.3;
              })(),
          )
          .map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 60)),
      opt.scene,
    );
    for (const t of now) {
      if (last.get(t)?.to === i - 1) last.get(t).to = i;
      else {
        const s = { t, from: i, to: i };
        spans.push(s);
        last.set(t, s);
      }
    }
    if (note || opt['no-words']) break;
  }
  if (!note && !opt['no-words'])
    note = `words through the scene. Is each still true for as long as it shows?${spans.map((s) => `\n      ${(s.from / 40).toFixed(2)} to ${(s.to / 40).toFixed(2)}  ${s.t}`).join('')}`;
} else {
  // walk down once so pictures load and anything that fades in has done so
  await p.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    scrollTo(0, 0);
  });
  await wait(900);
  await add();
  await p.evaluate(() =>
    document.querySelectorAll('details').forEach((d) => {
      d.open = true;
    }),
  );
  await wait(300);
  await add();
  await p.evaluate(() =>
    document.querySelectorAll('details').forEach((d) => {
      d.open = false;
    }),
  );
  await wait(200);
  const H1 = p.viewport().height,
    T = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0, n = 0; n < 24; y += H1 * 0.85, n++) {
    await p.evaluate((y) => scrollTo(0, y), y);
    await wait(n ? 160 : 400);
    await hard();
    if (y + H1 >= T) break;
  }
  if (layered)
    note = `${layered} pieces sit in fixed or sticky parts and were not compared with the page behind them. For a pinned scene, run again with --scene`;
}
const wide = await tooWide(p, w);
if (wide > 0) bad.add(`the page is ${wide} px too wide`);
if (!count) bad.add('no text found: the check looked at nothing');
const p0 = p.viewport();
await b.close();
console.log(
  bad.size ? 'FAIL' : 'PASS',
  'text',
  `${w}x${p0.height}`,
  mode,
  opt.scene ? `scene ${opt.scene}` : '',
  `${count} pieces of text`,
  [...bad].map((x) => `\n   ${x}`).join(''),
  note ? `\n   note: ${note}` : '',
  marked.size
    ? `\n   note: marked in the page as checked by eye, so not measured: ${[...marked].join(', ')}`
    : '',
  passing.size
    ? `\n   note: things pass behind this text, look at it: readable a little before and after, but not at this point: ${[...passing].slice(0, 6).join(' | ')}`
    : '',
  busy.size ? `\n   note: things pass behind this text, look at it: ${[...busy].slice(0, 8).join(', ')}` : '',
);
process.exit(bad.size ? 1 : 0);
