// node shoot.mjs <url> <out-folder> <name> [width=1440] [height] [full|calm] [--scene "<selector>" --at 0,0.25,0.5,1]
// Scrolls the page in steps, saves one contact sheet of the frames, and lists errors, missing or blank pictures, broken words and sideways scroll.
// Anything under 1100 wide is treated as a touch screen: tablets are not small desktops.
// With --scene it photographs one pinned scene instead, at the points you name (0 = it starts, 1 = it lets go).
// The browser asks for reduced motion on purpose: "full" must still animate, because many clients' computers have animation off.
import fs from 'node:fs';
import path from 'node:path';
import { open, wait, limit, withQuery } from './browser.mjs';
import {
  flags,
  points,
  sceneTo,
  picturesIn,
  brokenWords,
  tooWide,
  blankPictures,
  sheet,
} from './page-tools.mjs';
const { args, opt } = flags(process.argv.slice(2)),
  [url, dir, name, W = '1440', H, mode = 'full'] = args;
if (!name || opt.scene === true) {
  console.log(
    'node shoot.mjs <url> <out-folder> <name> [width] [height] [full|calm] [--scene "<selector>" --at 0,0.25,0.5,1]',
  );
  process.exit(1);
}
limit(110000);
const w = +W,
  h = +H || (w > 700 ? 900 : 844),
  touch = w < 1100,
  icon = (u) => /\/favicon\.ico$/.test(u || ''),
  tag = `${name}-${w}x${h}-${mode}${opt.scene ? '-scene' : ''}`,
  tmp = path.join(dir, '_frames');
fs.mkdirSync(tmp, { recursive: true });
const b = await open(),
  p = await b.newPage(),
  errs = [],
  files = [],
  broken = new Set();
// the message, and where it happened, on one line
p.on('pageerror', (e) => {
  // in your own code, not inside the pack's engine that noticed it
  const at = [...(e.stack || '').matchAll(/\/([^/?\s)]+)(?:\?[^\s:)]*)?:(\d+):\d+/g)]
    .map((m) => `${m[1]} line ${m[2]}`)
    .find((x) => !/^(front-scene|object-scene|scroll-scene|stages|motion-switch)\.js/.test(x));
  errs.push(e.message.split('\n')[0] + (at ? `, in ${at}` : ''));
});
p.on('console', (m) => m.type() === 'error' && !icon(m.location()?.url) && !/^The scene (failed to start|stopped)|^Failed to load resource/.test(m.text()) && errs.push(m.text()));
p.on('requestfailed', (r) => errs.push('failed ' + r.url()));
p.on('response', (r) => r.status() >= 400 && !icon(r.url()) && errs.push(`${r.status()} ${r.url()}`));
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
await p.goto(withQuery(url, { motion: mode, bare: 1, once: 0 }), { waitUntil: 'load' });
await wait(1700);
const snap = async () => {
  await picturesIn(p);
  (await brokenWords(p)).forEach((x) => broken.add(x));
  const f = path.join(tmp, `${tag}-${String(files.length).padStart(2, '0')}.jpg`);
  await p.screenshot({ path: f, type: 'jpeg', quality: 70 });
  files.push(f);
};
let note = '';
if (opt.scene) {
  for (const q of points(opt.at)) {
    const far = await sceneTo(p, opt.scene, q);
    if (!far) note = 'the scene is not pinned at this size';
    await snap();
    if (!far) break;
  }
} else {
  // three quarters of a screen at a time, to the real end. The page can grow or shrink on the way (a scene that closes,
  // pictures arriving), so its height is read again at every step
  const end = () => p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i < 40; i++) {
    if (i) {
      const from = await p.evaluate(() => scrollY);
      if (from >= (await end()) - 2) break;
      // real wheel steps where possible, so pinned scenes and smooth scroll behave as they do for a person
      const y = Math.min(await end(), from + Math.round(h * 0.75));
      if (!touch) {
        await p.mouse.move(w / 2, h / 2);
        for (let k = 0; k < 4; k++) {
          await p.mouse.wheel({ deltaY: (y - from) / 4 });
          await wait(50);
        }
      } else await p.evaluate((y) => scrollTo(0, y), y);
      await wait(520);
      if ((await p.evaluate(() => scrollY)) <= from + 2) {       // the wheel was held up: go there directly
        await p.evaluate((y) => scrollTo(0, y), y);
        await wait(400);
      }
    }
    await snap();
  }
  // pictures without a set size make the page grow while scrolling, so finish the last stretch
  for (
    let k = 0;
    k < 20 && (await p.evaluate(() => scrollY + innerHeight < document.documentElement.scrollHeight - 40));
    k++
  ) {
    await p.evaluate(() => scrollBy(0, innerHeight));
    await wait(400);
  }
}
const chk = await p.evaluate(() => ({
  motion: document.documentElement.className,
  brokenImages: [...document.images].filter((i) => i.complete && !i.naturalWidth).length,
  reachedEnd: scrollY + innerHeight > document.documentElement.scrollHeight - 40,
}));
chk.sideways = await tooWide(p, w);
const broke = await p.evaluate(() => document.querySelector('[data-scene-error]')?.dataset.sceneError);
if (broke) errs.unshift(`the scene failed to start: ${broke}`);
const blank = await blankPictures(p);
if (opt.scene) delete chk.reachedEnd;
const out = path.join(dir, `${tag}.jpg`);
await sheet(b, out, files);
await b.close();
const ok =
  !errs.length &&
  chk.sideways <= 0 &&
  !chk.brokenImages &&
  !broken.size &&
  !blank.length &&
  chk.reachedEnd !== false;
// one short line, then each fault on a line of its own, whole, so check-all can repeat it exactly
const faults = [
  ...errs.map((e) => `error: ${e}`),
  chk.sideways > 0 && `the page is ${chk.sideways} px too wide: it scrolls sideways`,
  chk.brokenImages && `${chk.brokenImages} picture${chk.brokenImages > 1 ? 's' : ''} did not load`,
  broken.size && `words broken in two: ${[...broken].join(', ')}`,
  blank.length && `pictures that are one flat color: ${blank.join(', ')}`,
  chk.reachedEnd === false && 'the frames never reached the end of the page',
].filter(Boolean);
console.log(
  `${ok ? 'PASS' : 'FAIL'} frames ${w}x${h} ${mode}${opt.scene ? ' scene' : ''}: ${files.length} frames${note ? ', ' + note : ''}`,
  faults.map((x) => `\n   ${x}`).join(''),
  `\n   note: sheet ${out}`,
);
process.exit(ok ? 0 : 1);
