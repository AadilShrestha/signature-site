// node add-library.mjs <gsap|lenis> <folder>
// Copies an animation library from its official npm package (installed by npm install) into a site's folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [name, dir] = process.argv.slice(2),
  from = (p) => fileURLToPath(new URL(`./node_modules/${p}`, import.meta.url));
const sets = {
  gsap: {
    files: ['gsap.min.js', 'ScrollTrigger.min.js', 'SplitText.min.js'].map((f) => `gsap/dist/${f}`),
    note: 'GSAP is free in websites, commercial ones included, under its own licence: https://gsap.com/standard-license\nKeep the notice at the top of each file. It may not be used in tools that let people build animations without code and compete with Webflow.',
  },
  lenis: {
    files: ['lenis/dist/lenis.min.js', 'lenis/LICENSE'],
    note: 'Lenis is MIT licensed. Keep lenis-LICENSE.txt beside it.',
  },
};
if (!sets[name] || !dir) {
  console.log('node add-library.mjs <gsap|lenis> <folder>');
  process.exit(1);
}
if (!fs.existsSync(from(sets[name].files[0]))) {
  console.log('Run npm install in the kit folder first.');
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
for (const f of sets[name].files) {
  const to = path.join(dir, f.endsWith('LICENSE') ? 'lenis-LICENSE.txt' : path.basename(f));
  fs.copyFileSync(from(f), to);
  console.log(to);
}
console.log(
  `${name} ${JSON.parse(fs.readFileSync(from(`${name}/package.json`), 'utf8')).version}. ${sets[name].note}`,
);
