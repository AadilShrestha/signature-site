// node still.mjs <url> "<canvas or svg selector>" <out.webp> [--scene "<selector>" --at 0.5] [--size 1440x900] [--scale 1.25] [--quality 82]
// Photographs a drawn scene on its own, without the words over it. Use it for the still version, section pictures and the share image.
import fs from 'node:fs';
import path from 'node:path';
import { open, wait, limit, withQuery } from './browser.mjs';
import { flags, sceneTo, sceneRuns, isFlat } from './page-tools.mjs';
const {
  args: [url, target, out],
  opt,
} = flags(process.argv.slice(2));
if (!out) {
  console.log(
    'node still.mjs <url> "<canvas or svg selector>" <out.webp> [--scene "<selector>" --at 0.5] [--size 1440x900] [--scale 1.25] [--quality 82]',
  );
  process.exit(1);
}
limit(60000);
const type = { '.webp': 'webp', '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg' }[
  path.extname(out).toLowerCase()
];
if (!type) {
  console.log('The file name must end in .webp, .png or .jpg');
  process.exit(1);
}
const [w, h] = String(opt.size || '1440x900')
  .split('x')
  .map(Number);
const b = await open(),
  p = await b.newPage();
p.on('pageerror', (e) => console.log('page error:', e.message));
await p.setViewport({
  width: w,
  height: h,
  deviceScaleFactor: +(opt.scale || 1.25),
  isMobile: w < 700,
  hasTouch: w < 700,
});
await p.goto(withQuery(url, { motion: 'full', bare: 1, once: 0 }), { waitUntil: 'load' });
await wait(2500);
if (opt.scene) await sceneTo(p, opt.scene, +(opt.at ?? 0));
else await sceneRuns(p);
const el = await p.$(target);
if (!el) {
  console.log(`Nothing on the page matches ${target}`);
  process.exit(1);
}
await p.addStyleTag({
  content: `body *{visibility:hidden!important} ${target},${target} *{visibility:visible!important;opacity:1!important}`,
});
await wait(300);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
// only what is on screen now: moving or resizing the page would blank a 3D canvas
const clip = await el.evaluate((e) => {
  const r = e.getBoundingClientRect(),
    x = Math.max(0, r.left),
    y = Math.max(0, r.top);
  return {
    x: x + scrollX,
    y: y + scrollY,
    width: Math.min(innerWidth, r.right) - x,
    height: Math.min(innerHeight, r.bottom) - y,
  };
});
if (clip.width < 1 || clip.height < 1) {
  console.log(
    h <= 460
      ? `${target} is not on screen. A window ${h} px high counts as a phone on its side, where the scene shows its still version. Use 480 or more, for a phone: --size 390x480 --scale 2`
      : `${target} is not on screen. Name its section with --scene`,
  );
  process.exit(1);
}
const flat = await isFlat(b, await p.screenshot({ type: 'jpeg', clip, captureBeyondViewport: false }));
await p.screenshot({
  path: out,
  clip,
  captureBeyondViewport: false,
  type,
  ...(type === 'png' ? {} : { quality: +(opt.quality || 82) }),
});
await b.close();
console.log(
  out,
  `${Math.round(fs.statSync(out).size / 1024)} KB`,
  flat ? 'WARNING: the picture is one flat color' : '',
);
