// node check-page.mjs <url> [--scene "<selector>"] [--action "<selector>"] [--form "<selector>"] [--fill "#zip=55802"] [--done "<selector>"] [--out <folder>]
// The checks that are easy to skip by hand: first screen in both versions, script blocked, no 3D, calm motion, phone on its side, keyboard, in-page links, form.
// Nothing is ever sent: once the form test starts, every request the page makes is answered by this script and listed.
// --fill gives a field a value this script cannot guess; repeat it for more fields. --done is what should appear after sending.
import fs from 'node:fs';
import path from 'node:path';
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, tooWide, blankPictures } from './page-tools.mjs';
const {
  args: [url],
  opt,
} = flags(process.argv.slice(2));
if (!url) {
  console.log(
    'node check-page.mjs <url> [--scene "<selector>"] [--action "<selector>"] [--form "<selector>"] [--fill "#zip=55802"] [--done "<selector>"] [--out <folder>]',
  );
  process.exit(1);
}
limit(240000);
const b = await open();
let failed = false;
const lines = [];
const say = (ok, name, more = '') => {
  if (ok === false) failed = true;
  lines.push(`${ok === null ? 'NOTE' : ok ? 'PASS' : 'FAIL'} ${name}${more ? ': ' + more : ''}`);
};
const page = async (w, h, motion, before) => {
  const p = await (await b.createBrowserContext()).newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.setViewport({
    width: w,
    height: h,
    isMobile: Math.min(w, h) < 500,
    hasTouch: Math.min(w, h) < 500,
  });
  if (before) await before(p);
  await p.goto(withQuery(url, { motion, bare: 1, once: 0 }), { waitUntil: 'load' });
  await wait(1500);
  await p.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
  });
  return p;
};
const save = async (p, name, full) => {
  if (opt.out) {
    fs.mkdirSync(opt.out, { recursive: true });
    await p.screenshot({
      path: path.join(opt.out, name + '.jpg'),
      type: 'jpeg',
      quality: 65,
      fullPage: !!full,
    });
  }
};
// words a visitor cannot see, after walking down the page once
const hiddenWords = async (p) => {
  const T = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < T; y += 500) {
    await p.evaluate((y) => {
      // remember what has been visible at least once: some words are meant to leave again
      scrollTo(0, y);
      window.__seen ||= new WeakSet();
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const e = walk.currentNode.parentElement;
        if (e.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
          window.__seen.add(walk.currentNode);
      }
    }, y);
    await wait(90);
  }
  await wait(1000);
  return p
    .evaluate(() => {
      const out = [],
        walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n = 0;
      while (walk.nextNode()) {
        const t = walk.currentNode,
          e = t.parentElement;
        if (
          !t.nodeValue.trim() ||
          e.closest(
            'script, style, noscript, template, option, [hidden], [aria-hidden=true], details:not([open]) > :not(summary)',
          )
        )
          continue;
        n++;
        let see = 1;
        for (let x = e; x && x !== document.body; x = x.parentElement) see *= +getComputedStyle(x).opacity;
        if (!e.checkVisibility() || window.__seen.has(t)) continue; // display: none is a decision, invisible is usually an accident
        if (see < 0.1 || !e.checkVisibility({ visibilityProperty: true })) {
          out.push(t.nodeValue.trim().slice(0, 30));
          (window.__shy ||= []).push(e);
        }
      }
      return { n, out };
    })
    .then(async (r) => {
      // second chance: go to each one and wait, in case the walk was too quick for a fade
      if (!r.out.length || r.out.length > 40) return r;
      const out = [];
      for (let i = 0; i < r.out.length; i++) {
        await p.evaluate((i) => window.__shy[i].scrollIntoView({ block: 'center' }), i);
        await wait(i ? 350 : 900);
        if (i === r.out.length - 1) await wait(900);
      }
      for (let i = 0; i < r.out.length; i++)
        if (
          await p.evaluate((i) => {
            let see = 1;
            for (let x = window.__shy[i]; x && x !== document.body; x = x.parentElement)
              see *= +getComputedStyle(x).opacity;
            return see < 0.1 || !window.__shy[i].checkVisibility({ visibilityProperty: true });
          }, i)
        )
          out.push(r.out[i]);
      return { ...r, out };
    });
};
const pinned = (p) =>
  p.evaluate(
    () =>
      document.querySelectorAll('.pin-spacer').length +
      [...document.querySelectorAll('body *')].filter(
        (e) =>
          getComputedStyle(e).position === 'sticky' &&
          e.offsetHeight > innerHeight * 0.75 &&
          e.parentElement.offsetHeight > e.offsetHeight * 1.3,
      ).length,
  );

// things marked hidden that a style such as display: grid shows anyway
const showingHidden = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('[hidden]')]
      .filter((e) => e.checkVisibility())
      .map((e) => `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList[0] ? '.' + e.classList[0] : ''}>`),
  );

const jobs = {
  async 'page basics'() {
    const p = await page(1440, 900, 'full');
    say(!p.errs.length, 'no script errors', p.errs.join(' | '));
    if (opt.scene) {
      await p.evaluate((s) => document.querySelector(s)?.scrollIntoView(), opt.scene);
      await wait(1500);
      const why = await p.evaluate(() => document.querySelector('[data-scene-error]')?.dataset.sceneError);
      say(!why, 'the scene starts', why ? `the scene failed to start: ${why}` : '');
    }
    const r = await p.evaluate(() => {
      const hs = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
        .filter((e) => !e.closest('[hidden]'))
        .map((e) => +e.tagName[1]);
      return {
        h1: hs.filter((x) => x === 1).length,
        skip: hs.some((x, i) => i && x > hs[i - 1] + 1),
        lang: document.documentElement.lang,
        title: document.title.trim(),
        desc: document.querySelector('meta[name=description]')?.content,
        og: ['og:title', 'og:description', 'og:image'].filter(
          (x) => !document.querySelector(`meta[property="${x}"]`),
        ),
        robots: document.querySelector('meta[name=robots]')?.content || '',
        noAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
        brackets: document.body.innerText.match(/\[[^\]\n]{1,40}\]/g) || [],
      };
    });
    say(
      r.h1 === 1 && !r.skip,
      'headings',
      r.h1 !== 1 ? `${r.h1} h1 headings, there should be one` : r.skip ? 'a heading level is skipped' : '',
    );
    say(
      !!(r.lang && r.title && r.desc),
      'language, title and description',
      [!r.lang && 'no lang', !r.title && 'no title', !r.desc && 'no description'].filter(Boolean).join(', '),
    );
    say(!r.noAlt, 'every picture has an alt attribute', r.noAlt ? `${r.noAlt} without` : '');
    say(
      r.og.length ? null : true,
      'link preview',
      r.og.length ? `missing ${r.og.join(', ')}, so a shared link will look bare` : '',
    );
    if (/noindex/.test(r.robots))
      say(null, 'hidden from search', 'the page has noindex. Right for a preview, remove it for a launch');
    if (r.brackets.length) say(null, 'brackets still on the page', [...new Set(r.brackets)].join(' '));
  },

  async 'first screen'() {
    await Promise.all(
      [
        [1280, 800],
        [360, 640],
      ].map(async ([w, h]) => {
        for (const motion of ['full', 'calm']) {
          const p = await page(w, h, motion),
            as = motion === 'calm' ? ', still version' : '',
            r = await p.evaluate((sel) => {
              const look = (e) => {
                if (!e) return 'missing';
                const r = e.getBoundingClientRect();
                return r.top >= 0 &&
                  r.bottom <= innerHeight &&
                  r.left >= 0 &&
                  r.right <= innerWidth &&
                  e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
                  ? ''
                  : 'not fully visible';
              };
              const acts = sel ? [...document.querySelectorAll(sel)].map(look) : null;
              return {
                h1: look(document.querySelector('h1')),
                action: acts && (acts.length ? (acts.includes('') ? '' : acts[0]) : 'missing'),
              };
            }, opt.action || '');
          say(!r.h1, `headline on the first screen, ${w}x${h}${as}`, r.h1);
          if (r.action !== null) say(!r.action, `main action on the first screen, ${w}x${h}${as}`, r.action);
          else if (w === 1280 && !as)
            say(null, 'main action on the first screen', 'NOT CHECKED, name it with --action');
        }
      }),
    );
  },

  async 'script blocked'() {
    const p = await page(1440, 900, 'full', (p) => p.setJavaScriptEnabled(false)),
      r = await hiddenWords(p);
    await save(p, 'no-script', true);
    say(
      r.n > 0 && !r.out.length,
      'everything readable with scripts blocked',
      r.out.length
        ? `${r.out.length} of ${r.n} pieces of text hidden: ${r.out.slice(0, 5).join(' | ')}`
        : r.n
          ? ''
          : 'no text at all',
    );
  },

  async 'no 3D'() {
    const p = await page(1440, 900, 'full', (p) =>
      p.evaluateOnNewDocument(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...a) {
          return /webgl|webgpu/.test(k) ? null : real.call(this, k, ...a);
        };
      }),
    );
    if (!(await p.$('canvas'))) return;
    await wait(700);
    const r = await p.evaluate((s) => {
      const box =
        (s && document.querySelector(s)) ||
        document.querySelector('canvas').closest('section, header, main') ||
        document.body;
      return [...box.querySelectorAll('img, svg')].some(
        (e) =>
          e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          e.getBoundingClientRect().width > innerWidth * 0.2,
      );
    }, opt.scene || '');
    await save(p, 'no-3d');
    say(
      !p.errs.length && r,
      'a still picture stands in when 3D is not available',
      p.errs.join(' | ') || (r ? '' : 'no picture seen where the scene should be'),
    );
  },

  async calm() {
    const p = await page(1440, 900, 'calm'),
      n = await pinned(p),
      r = await hiddenWords(p);
    say(!n, 'calm version pins nothing', n ? `${n} pinned parts` : '');
    say(!r.out.length, 'calm version shows all its words', r.out.slice(0, 5).join(' | '));
    const blank = await blankPictures(p);
    say(!blank.length, 'still version: no picture is one flat color', blank.join(', '));
  },

  async 'phone on its side'() {
    const p = await page(844, 390, 'full'),
      n = await pinned(p);
    await save(p, 'phone-side');
    say(
      !n,
      'phone on its side (844x390) pins nothing',
      n ? 'a pinned scene does not fit in 390 px of height. Show the still version there' : '',
    );
    say((await tooWide(p, 844)) <= 0, 'phone on its side has no sideways scroll');
  },

  async keyboard() {
    const p = await page(1440, 900, 'full');
    const want = await p.evaluate(() => {
      const css = (e) => {
        const s = getComputedStyle(e);
        return [
          s.outlineStyle === 'none' ? '' : s.outlineWidth + s.outlineColor,
          s.boxShadow,
          s.borderColor,
          s.backgroundColor,
          s.textDecorationLine,
        ].join();
      };
      window.__css = (e) =>
        css(e) +
        '|' +
        (e.closest('label') ? css(e.closest('label')) : '') +
        '|' +
        (e.nextElementSibling && e.matches('input') ? css(e.nextElementSibling) : '');
      window.__see = (e) => {
        let v = 1;
        for (let x = e.closest('label') || e; x && x !== document.body; x = x.parentElement)
          v *= +getComputedStyle(x).opacity;
        const r = (e.closest('label') || e).getBoundingClientRect();
        return v > 0.1 && r.width > 1 && r.bottom > 0 && r.top < innerHeight;
      };
      const all = [
        ...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex="0"]'),
      ];
      window.__rest = new Map(all.map((e) => [e, window.__css(e)]));
      return all.filter(
        (e) =>
          !e.disabled &&
          e.type !== 'hidden' &&
          e.type !== 'radio' &&
          e.checkVisibility({ visibilityProperty: true }),
      ).length;
    });
    const seen = [],
      bad = [];
    for (let i = 0; i < 140; i++) {
      await p.keyboard.press('Tab');
      await wait(i < 3 ? 250 : 45);
      const read = () =>
        p.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          return {
            again: !!e.__done,
            name: `${e.tagName.toLowerCase()} "${(e.innerText || e.name || e.id || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 26)}"`,
            ring: window.__css(e) !== window.__rest.get(e),
            see: window.__see(e),
          };
        });
      let r = await read();
      if (!r || r.again) break;
      if (!r.see || !r.ring) {
        await wait(600);
        r = (await read()) || r;
      } // give smooth scrolling and fades time to finish
      await p.evaluate(() => {
        document.activeElement.__done = true;
      });
      seen.push(r.name);
      if (!r.see) bad.push(`${r.name} takes focus but cannot be seen`);
      else if (!r.ring) bad.push(`${r.name} looks the same with focus`);
    }
    say(
      seen.length > 0 && !bad.length,
      `keyboard: ${seen.length} stops, focus always visible`,
      bad.slice(0, 6).join(' | '),
    );
    if (seen.length < want * 0.8)
      say(null, 'keyboard', `${want} things can be pressed but only ${seen.length} were reached`);
  },

  async links() {
    await Promise.all(
      [
        [1440, 900],
        [390, 844],
      ].map(async ([w, h]) => {
        const p = await page(w, h, 'full'),
          bad = [],
          ids = await p.evaluate(() => [
            ...new Set(
              [...document.querySelectorAll('a[href^="#"]')]
                .map((a) => a.getAttribute('href').slice(1))
                .filter((x) => x && x !== 'top'),
            ),
          ]);
        for (const id of ids) {
          if (
            !(await p.evaluate((id) => {
              const t = document.getElementById(id);
              if (t) {
                location.hash = '';
                location.hash = id;
              }
              return !!t;
            }, id))
          ) {
            bad.push(`#${id} goes nowhere`);
            continue;
          }
          await wait(700);
          const m = await p.evaluate((id) => {
            const t = document.getElementById(id),
              f = t.matches('h1, h2, h3') ? t : t.querySelector('h1, h2, h3, p, label') || t,
              top = f.getBoundingClientRect().top;
            let head = 0;
            for (
              let e = document.elementFromPoint(innerWidth / 2, 4);
              e && e !== document.body;
              e = e.parentElement
            ) {
              const r = e.getBoundingClientRect();
              if (/fixed|sticky/.test(getComputedStyle(e).position) && r.height < innerHeight * 0.3)
                head = r.bottom;
            }
            return top < head - 1
              ? 'its heading lands under the header'
              : top > innerHeight
                ? 'its heading lands below the screen'
                : '';
          }, id);
          if (m) bad.push(`#${id}: ${m}`);
        }
        if (ids.length)
          say(
            !bad.length,
            `in-page links land clear of the header, ${w} wide (${ids.length})`,
            bad.join(' | '),
          );
      }),
    );
  },

  async form() {
    const p = await page(390, 844, 'calm');
    // not named: the form with the most fields, not a small search or "type your words" box above it
    const sel =
      opt.form ||
      (await p.evaluate(() => {
        const all = [...document.forms];
        if (!all.length) return 'form';
        const n = (f) => f.querySelectorAll('input:not([type=hidden]), select, textarea').length;
        const f = all.reduce((a, b) => (n(b) > n(a) ? b : a));
        if (!f.id) f.id = 'kit-form';
        return '#' + f.id;
      }));
    if (!(await p.$(sel)))
      return say(
        null,
        'form',
        opt.form
          ? `nothing matches ${sel}`
          : 'NOT CHECKED, no form on the page itself. If it is an embedded one, test it by hand',
      );
    const sent = [];
    await p.setRequestInterception(true);
    p.on('request', (r) => {
      const kind = r.resourceType();
      if (r.method() === 'GET' && /image|font|stylesheet|script|media/.test(kind)) return r.continue();
      if (r.method() !== 'OPTIONS') sent.push(`${r.method()} ${r.url().slice(0, 90)}`);
      const page = kind === 'document';
      r.respond({
        status: 200,
        contentType: page ? 'text/html' : 'application/json',
        body: page ? '<p id="kit-left">left the page</p>' : '{"ok":true,"success":true}',
        headers: {
          'Access-Control-Allow-Origin': r.headers().origin || '*',
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Headers': 'content-type, accept, authorization, x-requested-with',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH',
        },
      });
    });
    const press = async () => {
      const e = (
        await p.evaluateHandle(
          (s) =>
            document
              .querySelector(s)
              ?.querySelector('button[type=submit], input[type=submit], button:not([type])') || null,
          sel,
        )
      ).asElement();
      if (!e) return false;
      await e.evaluate((x) => x.scrollIntoView({ block: 'center' }));
      await wait(350);
      await e.tap().catch(() => {
        throw new Error('the send button could not be pressed. Is it hidden, covered or outside the page?');
      });
      await wait(600);
      return true;
    };
    if (!(await press())) return say(false, 'form', 'no send button in it');
    const empty = await p.evaluate((s) => {
      const f = document.querySelector(s);
      if (!f) return null;
      const a = document.activeElement,
        bad = [...f.elements].filter((e) => e.willValidate && !e.validity.valid),
        // checked by the page's own script instead of required: the field it sent focus to says what is wrong
        said = (a?.getAttribute('aria-describedby') || '')
          .split(/\s+/)
          .some((id) => document.getElementById(id)?.textContent.trim()),
        own = !bad.length && f.contains(a) && a !== f && (said || a?.getAttribute('aria-invalid') === 'true');
      return {
        bad: own ? 1 : bad.length,
        focus: own || bad.includes(a),
        told:
          !f.noValidate ||
          !!a?.getAttribute('aria-describedby') ||
          !!f.querySelector('[role=alert]:not(:empty), [aria-live]:not(:empty)'),
      };
    }, sel);
    if (!empty) return say(false, 'form: empty send', 'the page left without checking anything');
    say(
      empty.bad > 0 && empty.focus && empty.told && !sent.length,
      'form: an empty send is stopped, explained, and focus moves to the gap',
      !empty.bad
        ? 'nothing in it is required'
        : sent.length
          ? 'it sent anyway'
          : !empty.focus
            ? 'focus did not move to the first gap'
            : !empty.told
              ? 'no message found'
              : '',
    );
    if (!empty.bad)
      return say(null, 'form: full send', 'NOT CHECKED, because an empty form already counts as sent. Make the one field you need required, then run --only page');
    const fill = Object.fromEntries(
      []
        .concat(opt.fill || [])
        .filter((x) => x !== true)
        .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
    );
    const state = await p.evaluate(
      (s, fill) => {
        const f = document.querySelector(s),
          day = new Date(Date.now() + 864e6).toISOString().slice(0, 10);
        let stale = '';
        const guess = {
          email: 'test@example.com',
          tel: '555 010 0199',
          url: 'https://example.com',
          date: day,
          month: day.slice(0, 7),
          time: '10:00',
          number: '2',
        };
        const set = (e, v) => {
          Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, v);
          for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true }));
          e.dispatchEvent(new FocusEvent('blur'));
        };
        for (const e of f.elements) {
          if (
            !e.matches('input, select, textarea') ||
            e.disabled ||
            e.readOnly ||
            /^(hidden|submit|button|file|reset|image)$/.test(e.type) ||
            !(e.closest('label') || e).checkVisibility()
          )
            continue;
          const was = e.getAttribute('aria-invalid') === 'true',
            mine = Object.keys(fill).find((k) => e.matches(k));
          if (e.type === 'checkbox' || e.type === 'radio') {
            if (e.required && ![...f.elements].some((x) => x.name === e.name && x.checked)) e.click();
          } else if (mine) set(e, fill[mine]);
          else if (e.tagName === 'SELECT') {
            const o = [...e.options].find((o) => o.value && !o.disabled);
            if (o) set(e, o.value);
          } else
            set(
              e,
              guess[e.type] ||
                (/mail/i.test(e.name + e.id)
                  ? guess.email
                  : /phone|tel/i.test(e.name + e.id)
                    ? guess.tel
                    : 'Test answer'),
            );
          if (was && e.validity.valid && e.getAttribute('aria-invalid') === 'true') stale = e.name || e.id;
        }
        return {
          left: [...f.elements]
            .filter((e) => e.willValidate && !e.validity.valid)
            .map((e) => (e.id ? '#' + e.id : `[name=${e.name}]`)),
          stale,
        };
      },
      sel,
      fill,
    );
    if (state.left.length)
      return say(
        null,
        'form: full send',
        `NOT CHECKED. Give a value for ${state.left.join(', ')} with --fill`,
      );
    say(
      !state.stale,
      'form: a message clears once the field is right',
      state.stale ? `${state.stale} still says it is wrong` : '',
    );
    const before = await p.evaluate(() => document.body.innerText);
    await press();
    await wait(1500);
    await save(p, 'form-done');
    const after = await p.evaluate(
      (s, done) => ({
        left: !!document.querySelector('#kit-left'),
        text: document.body.innerText,
        done: done ? !!document.querySelector(done)?.checkVisibility() : true,
        ask: [...(document.querySelector(s)?.elements || [])]
          .filter((e) => e.getAttribute('aria-invalid') === 'true')
          .map((e) => (e.id ? '#' + e.id : `[name=${e.name}]`)),
      }),
      sel,
      opt.done || '',
    );
    if (after.ask.length)
      return say(
        null,
        'form: full send',
        `NOT CHECKED, the page refused the test value in ${after.ask.join(', ')}. Give a better one with --fill`,
      );
    if (after.left)
      return say(
        null,
        'form: full send',
        `NOT CHECKED, the page left for ${sent[0]}. Check by hand where it lands`,
      );
    const fresh = after.text
      .split('\n')
      .map((x) => x.trim())
      .filter((x) => x && !before.includes(x))
      .join(' ')
      .slice(0, 220);
    const claims =
      /thank|sent|received|got it|be in touch|on its way/i.test(fresh) &&
      !/nothing (was |has been |is )?sent|not sent|no (order|message|request)|did ?n.t send|concept|demo/i.test(
        fresh,
      );
    say(
      after.done && fresh.length > 0,
      'form: something answers after a full send',
      !after.done ? `${opt.done} did not appear` : fresh ? `"${fresh}"` : 'nothing new appeared on the page',
    );
    const ghosts = await showingHidden(p);
    say(!ghosts.length, 'form: what should be gone after sending is gone', ghosts.length ? `${ghosts.join(', ')} has the hidden attribute but still shows. Add [hidden] { display: none !important }` : '');
    const stays = await p.evaluate((s) => {
      const b = document.querySelector(s)?.querySelector('button[type=submit], input[type=submit], button:not([type])');
      return !!b && !b.disabled && b.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    }, sel);
    if (stays) say(null, 'form: after sending', 'NOT CHECKED, the form and its button are still there beside the answer. Is that meant?');
    say(
      !(claims && !sent.length),
      'form: the answer is honest',
      claims && !sent.length
        ? 'it says the message went, but nothing left the page'
        : sent.length
          ? `it would have sent: ${sent.join(' | ')}`
          : 'nothing was sent, and it does not claim otherwise',
    );
  },
};
for (const [k, f] of Object.entries(jobs))
  await f().catch((e) => say(false, k, 'the check itself stopped: ' + e.message.slice(0, 160))); // one after another: easier on the computer
await b.close();
console.log(lines.sort((a, b) => 'FNP'.indexOf(a[0]) - 'FNP'.indexOf(b[0])).join('\n'));
console.log('Still yours to do: a real phone, Safari, Firefox and a screen reader.');
process.exit(failed ? 1 : 0);
