// node check-clicks.mjs <url> [--action "<selector>"] [--motion full|calm] [--quick]
// Walks down the page as a visitor would and presses every main button with a real mouse click (desktop) or finger tap (tablet, phone).
// Fails when the press lands on something else, such as an invisible layer lying over the button. A scripted .click() misses that.
// Main buttons: links and buttons with their own background or border, plus everything that matches --action.
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, stopped } from './page-tools.mjs';
const {
  args: [url],
  opt,
} = flags(process.argv.slice(2));
if (!url) {
  console.log('node check-clicks.mjs <url> [--action "<selector>"] [--motion full|calm] [--quick]');
  process.exit(1);
}
limit(220000);
const b = await open(),
  motion = opt.motion || 'full',
  extra = []
    .concat(opt.action || [])
    .filter((x) => x !== true)
    .join(', ');
// --quick leaves out the short laptop and the tablet
const sizes = [
  [1440, 900, false],
  [390, 844, true],
  ...(opt.quick
    ? []
    : [
        [1366, 650, false],
        [820, 1180, true],
      ]),
];
const run = async ([w, h, touch]) => {
  const p = await (await b.createBrowserContext()).newPage();
  await p.evaluateOnNewDocument(() => {
    // while armed, a press is recorded and goes no further
    window.__press = { armed: false, hit: null };
    addEventListener(
      'click',
      (e) => {
        if (!window.__press.armed) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        window.__press.hit = e.target;
      },
      true,
    );
  });
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
  await p.goto(withQuery(url, { motion, bare: 1, once: 0 }), { waitUntil: 'load' });
  await wait(1800);
  await p.evaluate((extra) => {
    document.documentElement.style.scrollBehavior = 'auto';
    const boxed = (e) => {
      const s = getComputedStyle(e);
      return (
        e.getBoundingClientRect().height >= 28 &&
        (s.backgroundImage !== 'none' ||
          !/^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(s.backgroundColor) ||
          (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0))
      );
    };
    window.__buttons = [...document.querySelectorAll('a[href], button, [role=button], input[type=submit]')]
      .filter((e) => (extra && e.matches(extra)) || boxed(e))
      .map((e) => ({
        e,
        ok: false,
        seen: false,
        why: '',
        name: (e.innerText || e.value || e.getAttribute('aria-label') || e.tagName)
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 40),
      }));
    if (extra && !document.querySelector(extra))
      window.__buttons.push({
        e: document.createElement('i'),
        seen: true,
        ok: false,
        why: 'nothing on the page matches it',
        name: extra,
      });
  }, extra);
  const press = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const total = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0, first = true; ; first = false) {
    await p.evaluate((y) => scrollTo(0, y), y);
    await wait(first ? 300 : 420);
    const ready = await p.evaluate((first) =>
      window.__buttons
        .map((x, i) => {
          if (
            x.ok ||
            x.final ||
            !x.e.isConnected ||
            !x.e.checkVisibility({ visibilityProperty: true }) ||
            x.e.disabled
          )
            return null;
          let see = 1;
          for (let n = x.e; n && n !== document.body; n = n.parentElement)
            see *= +getComputedStyle(n).opacity;
          const r = x.e.getClientRects()[0];
          // on the first screen it has to be whole; further down, any part will do: it is put in the middle before pressing
          const out = first ? r && (r.top < 0 || r.bottom > innerHeight) : r && (r.bottom <= 0 || r.top >= innerHeight);
          if (!r || see < 0.95 || out || r.left < 0 || r.right > innerWidth)
            return null;
          x.seen = true;
          let hit = 0;
          for (let a = 1; a < 10; a++)
            for (const f of [0.2, 0.5, 0.8])
              if (x.e.contains(document.elementFromPoint(r.x + (r.width * a) / 10, r.y + r.height * f)))
                hit++;
          return { i, x: r.x + r.width / 2, y: r.y + r.height / 2, hit };
        })
        .filter(Boolean),
      first,
    );
    for (let t of ready) {
      // below the first screen, put the button in the middle first: at the edge a sticky header or bar can lie over
      // part of it only at that one scroll position. Then measure again, and note what covers the points that miss
      if (!first) {
        t = await p.evaluate((i) => {
          const x = window.__buttons[i];
          x.e.scrollIntoView({ block: 'center', behavior: 'instant' });
          return i;
        }, t.i);
        await wait(380);
        t = await p.evaluate((i) => {
          const x = window.__buttons[i],
            r = x.e.getClientRects()[0],
            cover = {};
          let hit = 0;
          for (let a = 1; a < 10; a++)
            for (const f of [0.2, 0.5, 0.8]) {
              const e = document.elementFromPoint(r.x + (r.width * a) / 10, r.y + r.height * f);
              if (x.e.contains(e)) hit++;
              else if (e) {
                const k = `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : ''}>`;
                cover[k] = (cover[k] || 0) + 1;
              }
            }
          x.cover = Object.entries(cover)
            .sort((a, b) => b[1] - a[1])
            .map(([k, n]) => `${k} (${n})`)
            .join(', ');
          return { i, x: r.x + r.width / 2, y: r.y + r.height / 2, hit };
        }, t);
      }
      await p.evaluate(() => {
        window.__press.armed = true;
        window.__press.hit = null;
      });
      await press(t.x, t.y);
      await wait(touch ? 380 : 60);
      const link = await p.evaluate(
        ({ i, hit, first }) => {
          const x = window.__buttons[i],
            got = window.__press.hit;
          window.__press.armed = false;
          const label = (e) =>
            e
              ? `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''}>`
              : '';
          x.ok = !!got && x.e.contains(got) && hit >= 19;
          if (!x.ok) {
            x.why = !got
              ? 'no click arrived anywhere'
              : x.e.contains(got)
                ? `only ${hit} of 27 points on it can be pressed${x.cover ? `; the others land on ${x.cover}` : ''}`
                : `the press landed on ${label(got)} instead. If that is an invisible layer, give it pointer-events: none`;
            x.final = first;
            return null;
          } // on the first screen there is no second chance
          const id = (x.e.getAttribute('href') || '').match(/^#(.+)/);
          return id && document.getElementById(id[1]) ? id[1] : null;
        },
        { ...t, first },
      );
      if (link) {
        // an in-page link: press again for real and see whether it arrives
        await press(t.x, t.y);
        await stopped(p);
        await p.evaluate(
          ({ i, link }) => {
            const r = document.getElementById(link).getBoundingClientRect();
            if (r.top > innerHeight * 0.75 || r.bottom < 40) {
              const x = window.__buttons[i];
              x.ok = false;
              x.final = true;
              x.why = `pressed, but #${link} did not come into view`;
            }
          },
          { i: t.i, link },
        );
        await p.evaluate((y) => scrollTo(0, y), y);
        await wait(260);
      }
    }
    if (y >= total) break;
    y = Math.min(total, y + Math.round(h * 0.55));
  }
  const all = await p.evaluate(() =>
    window.__buttons.map(({ ok, seen, why, name }) => ({ ok, seen, why, name })),
  );
  const tag = `${w}x${h} ${touch ? 'tap' : 'click'}`,
    bad = all.filter((x) => x.seen && !x.ok),
    unseen = all.filter((x) => !x.seen);
  const fail = bad.length || !all.some((x) => x.ok);
  console.log(
    fail ? 'FAIL' : 'PASS',
    'buttons',
    tag,
    `${all.filter((x) => x.ok).length} of ${all.length - unseen.length} visible buttons work`,
    bad.map((x) => `\n   "${x.name}": ${x.why}`).join(''),
    !all.length ? '\n   no buttons found. Name yours with --action' : '',
    unseen.length
      ? `\n   note: not pressed, because it was never fully visible: ${[...new Set(unseen.map((x) => x.name))].join(', ')}`
      : '',
  );
  return !fail;
};
const results = [];
for (const s of sizes)
  results.push(
    await run(s).catch((e) => {
      console.log('FAIL', 'buttons', s.slice(0, 2).join('x'), e.message.slice(0, 160));
      return false;
    }),
  );
const ok = results.every(Boolean);
await b.close();
process.exit(ok ? 0 : 1);
