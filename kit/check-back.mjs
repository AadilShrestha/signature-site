// node check-back.mjs <url> --scene "<selector>" [--quick] [--size 390x844] [--out <folder>]
// Goes past the opening scene and back up, with a real wheel, real fingers and real keys, as a visitor would.
// Fails when the way back through the scene is longer than about two screens, when the page jumps as the scene closes,
// and when a menu link, a link with a # in it, a reload or "Play it again" lands in the wrong place. --quick skips the reloads and the tablet.
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, isFlat, unlike, sceneRuns } from './page-tools.mjs';
import fs from 'node:fs';
import path from 'node:path';

const {
  args: [url],
  opt,
} = flags(process.argv.slice(2));
if (!url || typeof opt.scene !== 'string') {
  console.log('node check-back.mjs <url> --scene "<selector>" [--quick] [--size 390x844] [--out <folder>]');
  process.exit(1);
}
limit(280000);
const b = await open(),
  sel = opt.scene;
let failed = false;

async function visit([w, h, touch]) {
  const size = `${w}x${h}`;
  const say = (ok, name, more = '') => {
    if (!ok) failed = true;
    console.log(ok ? 'PASS' : 'FAIL', size, name + (more ? `: ${more}` : ''));
  };
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
  const c = await p.createCDPSession();
  const load = async (hash = '') => {
    await p.goto('about:blank');
    await p.goto(withQuery(url, { motion: 'full' }) + hash, { waitUntil: 'load' });
    await wait(2500);
  };

  // one movement of a finger or a wheel. Positive goes down the page
  const move = async (dy) => {
    if (!touch) {
      await p.mouse.move(w / 2, h / 2);
      await p.mouse.wheel({ deltaY: dy });
      await wait(60);
      return;
    }
    const from = dy > 0 ? h * 0.8 : h * 0.2,
      send = (type, y) =>
        c.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: w * 0.5, y }],
        });
    await send('touchStart', from);
    for (let i = 1; i <= 8; i++) {
      await send('touchMove', from - (dy * i) / 8);
      await wait(10);
    }
    await send('touchEnd');
  };
  const drag = async (dy) => {
    if (!touch) return move(dy);
    const from = dy > 0 ? h * 0.8 : h * 0.2,
      send = (type, y) =>
        c.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: w * 0.5, y }],
        });
    await send('touchStart', from);
    for (let i = 1; i <= 8; i++) {
      await send('touchMove', from - (dy * i) / 8);
      await wait(16);
    }
    await wait(120);
    await send('touchMove', from - dy);
    await wait(60);
    await send('touchEnd');
  };
  const step = Math.round(touch ? h * 0.55 : 300);
  const state = () =>
    p.evaluate((sel) => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return { y: scrollY, top: r.top, bottom: r.bottom, long: r.height / innerHeight };
    }, sel);
  const past = async (extra = 0.5) => {
    for (let i = 0; i < 220; i++) {
      if ((await state()).bottom < -h * extra) return true;
      await move(step);
    }
    return false;
  };
  // goes up and counts how many screens the scene takes
  const up = async () => {
    let far = 0,
      last = await state(),
      stuck = 0;
    for (let i = 0; i < 260 && last.y > 2 && stuck < 12; i++) {
      await move(-step);
      const s = await state();
      // when the space closes, the position drops by the same amount and nothing moves on the screen: that isn't travel
      const travel = last.y - s.y - Math.max(0, (last.long - s.long) * h);
      // only the part of the movement with the scene on the screen: a flick that starts below it travels there first
      if (s.bottom > 0 && travel > 0) far += Math.max(0, Math.min(travel, s.bottom - Math.max(0, last.bottom)));
      stuck = s.y >= last.y ? stuck + 1 : 0;
      last = s;
    }
    await wait(700);
    const s = await state();
    return { screens: far / h, top: s.y };
  };
  const wayBack = (name, r) =>
    say(
      r.screens <= 2.2 && r.top <= 2,
      `${name}, the way back through the scene is short`,
      `${r.screens.toFixed(1)} screens${r.top > 2 ? `, and it stopped ${Math.round(r.top)} px from the top` : ''}`,
    );

  const target = (id) =>
    p.evaluate((id) => {
      const r = document.getElementById(id).getBoundingClientRect(),
        end = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
      return {
        top: Math.round(r.top),
        fine: r.top > -30 && (r.top < innerHeight * 0.4 || (end && r.top < innerHeight)),
      };
    }, id);
  // steady: no movement for a while
  const rest = async () => {
    let y = -1;
    for (let i = 0; i < 40; i++) {
      const n = (await state()).y;
      if (n === y) return;
      y = n;
      await wait(110);
    }
  };

  await load();
  await sceneRuns(p);
  if (!(await p.$(sel))) throw new Error(`nothing on the page matches ${sel}`);
  const first = await state();
  if (first.long < 1.3) {
    console.log('NOTE', size, 'the scene is not pinned at this size, so there is nothing to go back through');
    return p.browserContext().close();
  }

  // 1. past it, stop, back up. The end of the scene must be in the same place before and after its space closes
  await p.evaluate((sel) => {
    const scene = document.querySelector(sel);
    let height = scene.offsetHeight,
      end = null,
      before = 0;
    window.__closed = null;
    (function f() {
      const r = scene.getBoundingClientRect(),
        move = end === null ? 0 : r.bottom - end;
      if (r.height < height - 50 && !window.__closed)
        window.__closed = { by: Math.abs(move), moving: Math.abs(before) > 0.5 };
      height = r.height;
      end = r.bottom;
      before = move;
      requestAnimationFrame(f);
    })();
  }, sel);
  if (!(await past())) {
    say(
      false,
      'going down past the scene',
      'the page below it is too short to scroll the scene out of sight, so it can never close',
    );
    return p.browserContext().close();
  }
  await rest();
  await wait(1500);
  const closed = await p.evaluate(() => window.__closed);
  // while a finger is moving the page, its own movement is in the number too
  if (!closed) say(false, 'the scene closes after it has been passed', 'it kept its full length');
  else
    say(
      closed.by <= (closed.moving || touch ? h * 0.15 : 2),
      'nothing jumps when the scene closes',
      `${closed.by.toFixed(1)} px`,
    );
  wayBack('after a stop', await up());

  // 1b. turning back halfway through still scrolls the scene. Turning back at its end, still in sight, must not run it in reverse
  await load();
  const to = async (q) => {
    for (let i = 0; i < 90; i++) {
      const t = await state(),
        left = q * (t.long - 1) * h + t.top;
      if (left < 4) break;
      await drag(Math.min(step, Math.max(24, left)));
      await wait(60);
    }
    await rest();
    await wait(900);
  };
  await to(0.4);
  await drag(-step * 0.5);
  await rest();
  say((await state()).long > 1.3, 'turning back halfway still follows the scroll');
  await to(1);
  wayBack('turning back at the very end of the scene', await up());

  // 2. straight back up, watching every frame for a jump
  await load();
  await past(0.15);
  await p.evaluate((sel) => {
    const e = document.querySelector(sel).nextElementSibling || document.querySelector(sel);
    window.__worst = 0;
    let last = null;
    (function f() {
      const t = e.getBoundingClientRect().top;
      if (last !== null) window.__worst = Math.max(window.__worst, Math.abs(t - last));
      last = t;
      requestAnimationFrame(f);
    })();
  }, sel);
  const quick = await up();
  wayBack('straight back up', quick);
  const worst = await p.evaluate(() => window.__worst);
  say(
    worst < h * 0.6,
    'straight back up, no jump on the way',
    `biggest move in one frame ${Math.round(worst)} px`,
  );

  // 3. links that jump past the scene
  await load();
  const ids = await p.evaluate((sel) => {
    const scene = document.querySelector(sel),
      out = [];
    for (const a of document.querySelectorAll('a[href^="#"]')) {
      const t = document.getElementById(a.getAttribute('href').slice(1)),
        r = a.getBoundingClientRect();
      if (
        t &&
        !scene.contains(t) &&
        !t.contains(scene) &&
        scene.compareDocumentPosition(t) & 4 &&
        a.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
        r.top >= 0 &&
        r.bottom <= innerHeight &&
        r.width > 2
      )
        out.push(t.id);
    }
    return [...new Set(out)];
  }, sel);
  for (const id of ids.slice(0, touch || opt.quick ? 2 : 6)) {
    await load();
    const at = await p.evaluate(
      (id, sel) => {
        const a = [...document.querySelectorAll(`a[href="#${CSS.escape(id)}"]`)].find((x) => {
          const r = x.getBoundingClientRect();
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.width > 2 &&
            x.checkVisibility({ visibilityProperty: true, opacityProperty: true })
          );
        });
        const r = a.getBoundingClientRect();
        window.__ran = 0;
        let last = scrollY; // did it glide through the scene?
        (function f() {
          const s = document.querySelector(sel).getBoundingClientRect();
          if (scrollY !== last && s.bottom > innerHeight && s.top < -innerHeight * 0.3) window.__ran++;
          last = scrollY;
          requestAnimationFrame(f);
        })();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      },
      id,
      sel,
    );
    if (touch) await p.touchscreen.tap(at.x, at.y);
    else await p.mouse.click(at.x, at.y);
    await wait(700);
    await rest();
    await wait(700);
    const t = await target(id),
      ran = await p.evaluate(() => window.__ran);
    say(t.fine, `the link to #${id} lands there`, `its top is ${t.top} px from the top of the screen`);
    say(
      ran < 3,
      `the link to #${id} doesn't run the scene`,
      ran >= 3 ? `it went through it for ${ran} frames` : '',
    );
    wayBack(`from #${id}`, await up());
  }
  if (!ids.length) console.log('NOTE', size, 'NOT CHECKED: no link on the first screen leads past the scene');

  // 4. a link with a # in it, opened fresh
  if (ids.length) {
    await load('#' + ids[ids.length - 1]);
    const t = await target(ids[ids.length - 1]);
    say(t.fine, `opened at #${ids[ids.length - 1]}, it is there`, `${t.top} px`);
    wayBack('opened at a section', await up());
  }

  if (!opt.quick) {
    // 5. reload at the top plays it again, reload further down stays where it was
    await p.reload({ waitUntil: 'load' });
    await wait(1500);
    const top = await state();
    say(
      top.long > 1.3 && top.y < h * 0.3,
      'a reload at the top plays the scene again',
      top.long > 1.3 ? '' : 'it stayed closed',
    );
    await past(1.2);
    await rest();
    await wait(900);
    const lookAt = () =>
      p.evaluate(() => {
        for (const q of [0.5, 0.4, 0.6]) {
          const e = document.elementFromPoint(innerWidth / 2, innerHeight * q);
          if (e && e !== document.body && e !== document.documentElement) {
            const all = [...document.querySelectorAll('body *')];
            return {
              n: e.tagName + (e.textContent || '').trim().slice(0, 40),
              top: e.getBoundingClientRect().top,
              of: all.length,
            };
          }
        }
        return null;
      });
    const was = await lookAt();
    await p.reload({ waitUntil: 'load' });
    await wait(2000);
    const now = await lookAt();
    if (was)
      say(
        !!now && now.n === was.n && Math.abs(now.top - was.top) < h * 0.12,
        'a reload further down stays in place',
        now ? `moved ${Math.round(now.top - was.top)} px` : 'something else is there',
      );
    wayBack('after that reload', await up());
  }

  // 6. play it again
  await load();
  await past();
  await rest();
  await wait(900);
  await up();
  const again = await p.evaluate((sel) => {
    const e = [...document.querySelectorAll(`${sel} [data-replay], ${sel} .replay, ${sel} button`)].find(
      (x) =>
        /again|replay/i.test(x.innerText + (x.getAttribute('aria-label') || '') + x.className) &&
        x.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    );
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height };
  }, sel);
  if (!again) say(false, 'a "Play it again" button on the finished screen', 'none found');
  else {
    if (touch) {
      say(again.h >= 40, 'the button is big enough for a finger', `${Math.round(again.h)} px high`);
      await p.touchscreen.tap(again.x, again.y);
    } else {
      await p.evaluate((sel) => {
        const e = document.querySelector(`${sel} [data-replay], ${sel} .replay`);
        if (e) e.focus();
      }, sel);
      await p.keyboard.press('Enter');
      await wait(300);
      if ((await state()).long < 1.3) await p.mouse.click(again.x, again.y);
    }
    await wait(900);
    const s = await state();
    say(
      s.long > 1.3 && Math.abs(s.top) < 3,
      'it plays again, from the start',
      s.long > 1.3 ? `${Math.round(s.top)} px` : 'the scene stayed closed',
    );
    await past();
    await rest();
    await wait(900);
    wayBack('after playing it again', await up());
  }

  // 7. another window size afterwards
  if (!touch) {
    await past(0.5);
    await rest();
    await wait(500);
    await p.setViewport({ width: 1100, height: 760 });
    await wait(700);
    wayBack('after the window changed size', await up());
  } else if (w < 500) {
    const turn = async (side) => {
      await p.setViewport({ width: side ? h : w, height: side ? w : h, isMobile: true, hasTouch: true });
      await wait(1800);
    };
    const shot = () => p.screenshot({ type: 'png' });
    const atScene = () =>
      p.evaluate(
        (sel) =>
          scrollTo({
            top: document.querySelector(sel).getBoundingClientRect().top + scrollY,
            behavior: 'instant',
          }),
        sel,
      );

    // Numbers can be right while the picture is upside down or cut off, so these tests compare pictures
    await atScene();
    await wait(700);
    const upright = await shot();
    await turn(true);
    await atScene();
    await wait(500);
    const finished = await shot(); // the finished screen, on its side
    await turn(false);
    const s = await state();
    say(s.long < 1.6, 'turned on its side and back, the scene stays closed', `${s.long.toFixed(1)} screens`);
    await atScene();
    await wait(700);
    const same = await unlike(b, upright, await shot());
    say(
      same < 0.04,
      'turned on its side and back, the finished screen looks the same',
      `${Math.round(same * 100)}% of it is different`,
    );

    await load();
    await to(0.5);
    const place = async () => {
        const t = await state();
        return -t.top / Math.max(1, (t.long - 1) * h);
      },
      was = await place();
    await turn(true);
    const side = await shot(),
      where = await state();
    say(
      where.top <= 2 && where.bottom > w * 0.5,
      'turned in the middle of the scene, the scene is still on the screen',
      `its top is at ${Math.round(where.top)} px`,
    );
    await turn(false);
    const now = await place();
    say(
      Math.abs(now - was) < 0.06 || (await state()).long < 1.3,
      'turned back upright, the scene goes on where it was, or is finished',
      `from ${was.toFixed(2)} to ${now.toFixed(2)}`,
    );
    await p.setViewport({ width: h, height: w, isMobile: true, hasTouch: true });
    await p.goto('about:blank');
    await load();
    await atScene();
    await wait(700);
    // either is fine: the page as it opens on its side, or its finished screen
    const fresh = Math.min(await unlike(b, side, await shot()), await unlike(b, side, finished));
    const empty = await isFlat(b, side);
    say(
      fresh < 0.04 && !empty,
      'turned in the middle of the scene, it shows the scene as it opens on its side, or finished',
      empty ? 'the screen is empty' : `${Math.round(fresh * 100)}% of it is different from both`,
    );
    if (opt.out) {
      const dir = String(opt.out);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'turned-phone.png'), side);
      console.log(
        'NOTE',
        size,
        `look at ${path.join(dir, 'turned-phone.png')}: the same picture can still be a wrong one`,
      );
    }
  }
  await p.browserContext().close();
}

const sizes = opt.quick
  ? [
      [1440, 900, false],
      [390, 844, true],
    ]
  : [
      [1440, 900, false],
      [390, 844, true],
      [820, 1180, true],
    ];
const only = typeof opt.size === 'string' ? opt.size.split('x').map(Number) : null;
for (const s of only ? sizes.filter((x) => x[0] === only[0] && x[1] === only[1]) : sizes)
  await visit(s).catch((e) => {
    failed = true;
    console.log('FAIL', s.slice(0, 2).join('x'), 'the check itself stopped:', e.message.slice(0, 200));
  });
await b.close();
process.exit(failed ? 1 : 0);
