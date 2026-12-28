// node frame-times.mjs <url> "<scene selector>" [--slow 4] [--trace]
// Scrolls a pinned scene and measures the time between frames: on a first visit, with a mouse wheel that moves in steps, on a desktop
// and on a phone, with the processor slowed down 4 times. Says where in the scene it stuttered. --trace also says what the browser was doing.
// Run it with nothing else going on. It can't tell you how a real phone feels: try one.
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, sceneRuns } from './page-tools.mjs';
const {
    args: [url, sel],
    opt,
  } = flags(process.argv.slice(2)),
  slow = +(opt.slow || 4);
if (!sel) {
  console.log('node frame-times.mjs <url> "<scene selector>" [--slow 4] [--trace]');
  process.exit(1);
}
limit(150000);
const b = await open();

// scrolls inside the page and notes every gap between two frames
const measure = (p, how, seconds) =>
  p.evaluate(
    (sel, how, seconds) =>
      new Promise((done) => {
        const e = sel && document.querySelector(sel),
          box = e && (e.closest('.pin-spacer') || e);
        const top = e ? box.getBoundingClientRect().top + scrollY : 0,
          far = e ? box.offsetHeight - innerHeight : 0;
        document.documentElement.style.scrollBehavior = 'auto';
        const gaps = [];
        let begin = 0,
          last = 0,
          step = -1;
        requestAnimationFrame(function f(t) {
          if (!begin) begin = t;
          else gaps.push([t - last, (last - begin) / 1000 / seconds]);
          if (last && t - last > 35) console.timeStamp(`STUTTER ${Math.round(t - last)}`);
          last = t;
          const k = (t - begin) / 1000 / seconds;
          if (k >= 1) return done(gaps);
          if (how === 'steady') scrollTo(0, top + k * far);
          if (how === 'wheel') {
            const now = Math.floor((k * seconds) / 0.12);
            if (now !== step) {
              step = now;
              scrollTo(0, top + Math.min(far, ((now * 0.12) / seconds) * far));
            }
          }
          requestAnimationFrame(f);
        });
      }),
    sel,
    how,
    seconds,
  );
const sum = (gaps) => {
  const g = gaps.map((x) => x[0]).sort((a, b) => a - b),
    at = (q) => g[Math.min(g.length - 1, Math.floor(g.length * q))] || 0,
    usual = at(0.5);
  const bad = gaps.filter((x) => x[0] > Math.max(25, usual * 2.2));
  return {
    text: `${g.length} frames, usual ${usual.toFixed(1)} ms, 95% under ${at(0.95).toFixed(1)}, worst ${at(1).toFixed(0)}`,
    bad,
    worst: at(1),
    p95: at(0.95),
  };
};

// how busy is this computer by itself?
const idle = await b.newPage();
await idle.goto('about:blank');
await measure(idle, 'none', 1); // a new page's first frames are always slow, so they don't count
const base = sum(await measure(idle, 'none', 2));
await idle.close();
console.log(`An empty page on this computer now: ${base.text}`);
if (base.worst > 40)
  console.log(
    'NOTE: the computer is busy. The numbers below are worse than they should be. Close other work and run this again.',
  );

let ok = true;
for (const [name, w, h, dots, rate, how] of [
  ['desktop, first visit', 1440, 900, 1.5, 1, 'steady'],
  ['desktop, mouse wheel', 1440, 900, 1.5, slow, 'wheel'],
  ['phone, first visit', 390, 844, 3, slow, 'steady'],
]) {
  const p = await (await b.createBrowserContext()).newPage(),
    touch = w < 700;
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dots, isMobile: touch, hasTouch: touch });
  await p.goto(withQuery(url, { motion: 'full', bare: 1, once: 0 }), { waitUntil: 'load' });
  await wait(1200);
  await sceneRuns(p);
  if (!(await p.$(sel))) {
    console.log(`Nothing on the page matches ${sel}`);
    process.exit(1);
  }
  await wait(2300);
  const c = await p.createCDPSession();
  await c.send('Emulation.setCPUThrottlingRate', { rate });
  if (opt.trace)
    await p.tracing.start({ categories: ['devtools.timeline', 'toplevel', 'cc', 'gpu', 'blink'] });
  const r = sum(await measure(p, how, 8));
  const fail = r.bad.filter((x) => x[0] > 33).length > 4 || r.worst > 90;
  if (fail) ok = false; // 33 ms: two frames missed on a usual screen
  console.log(
    !fail ? 'PASS' : base.worst > 40 ? 'UNSURE' : 'FAIL',
    `${name}, processor ${rate}x slower:`,
    r.text,
    r.bad.length
      ? `\n   stutters (place in the scene, 0 to 1: ms): ${r.bad
          .slice(0, 12)
          .map((x) => `${x[1].toFixed(2)}: ${Math.round(x[0])}`)
          .join(', ')}`
      : '',
  );
  if (opt.trace) {
    const events = JSON.parse(Buffer.from(await p.tracing.stop()).toString()).traceEvents,
      threads = {};
    for (const e of events) if (e.name === 'thread_name') threads[`${e.pid}:${e.tid}`] = e.args.name;
    for (const s of events
      .filter((e) => e.name === 'TimeStamp' && /STUTTER/.test(e.args.data?.message))
      .slice(0, 4)) {
      console.log('   ' + s.args.data.message + ' ms, while the browser was busy with:');
      const seen = new Set();
      events
        .filter((e) => e.ph === 'X' && e.dur > 8000 && e.ts < s.ts && e.ts + e.dur > s.ts - 200000)
        .sort((a, b) => b.dur - a.dur)
        .filter((e) => {
          const id = e.name + threads[`${e.pid}:${e.tid}`];
          return seen.has(id) ? false : seen.add(id);
        })
        .slice(0, 5)
        .forEach((e) =>
          console.log(`      ${Math.round(e.dur / 1000)} ms  ${e.name}  (${threads[`${e.pid}:${e.tid}`]})`),
        );
    }
  }
  await p.browserContext().close();
}
await b.close();
console.log(ok ? '' : 'What to do about it: "Smoothness" in the skill\'s references/motion.md');
process.exit(ok ? 0 : 1);
