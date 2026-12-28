// node add-font.mjs <font-name> <folder>       for example: node add-font.mjs work-sans ../clients/name/site/fonts
// Fetches one open font from the Fontsource packages on npm, copies the Latin files and the licence, and prints the CSS to paste.
// Names are at fontsource.org, in lower case with dashes. Uses the variable version where there is one, otherwise weights 400 and 700.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const [name, dir] = process.argv.slice(2);
if (!dir || !/^[a-z0-9-]+$/.test(name)) {
  console.log('node add-font.mjs <font-name, lower case with dashes> <folder>');
  process.exit(1);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'font-')),
  sh = (c) => spawnSync(c, { shell: true, cwd: tmp, encoding: 'utf8' });
let pack = '';
for (const kind of ['@fontsource-variable', '@fontsource'])
  if (sh(`npm pack ${kind}/${name} --silent`).status === 0) {
    pack = kind;
    break;
  }
if (!pack) {
  console.log(
    `No package found for "${name}". Look the name up at fontsource.org, and check that you are online.`,
  );
  process.exit(1);
}
sh(`tar -xzf ${fs.readdirSync(tmp).find((f) => f.endsWith('.tgz'))}`);
const root = path.join(tmp, 'package'),
  read = (f) => fs.readFileSync(path.join(root, f), 'utf8'),
  files = fs.readdirSync(path.join(root, 'files'));
const info = JSON.parse(read('package.json')),
  css = read('index.css'),
  family = css.match(/font-family:\s*['"]?([^;'"]+)/)[1].trim(),
  range = css.match(/font-weight:\s*(\d+ \d+)/)?.[1];
const pick = files.filter((f) =>
  (pack.endsWith('variable')
    ? /-latin-wght-(normal|italic)\.woff2$/
    : /-latin-(400|700)-normal\.woff2$/
  ).test(f),
);
if (!pick.length) {
  console.log(`The package has no plain Latin files. It holds: ${files.slice(0, 12).join(', ')}`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
for (const f of pick) {
  fs.copyFileSync(path.join(root, 'files', f), path.join(dir, f));
  console.log(
    `@font-face { font-family: "${family}"; src: url("${f}") format("woff2"); font-weight: ${range || f.match(/-(\d+)-normal/)?.[1] || 400}; font-style: ${/italic/.test(f) ? 'italic' : 'normal'}; font-display: swap; }`,
  );
}
const lic = fs.readdirSync(root).find((f) => /^licen[cs]e/i.test(f));
if (lic) fs.copyFileSync(path.join(root, lic), path.join(dir, `${name}-LICENSE.txt`));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(
  `\n${info.name} ${info.version}, licence: ${info.license}. ${lic ? `Keep ${name}-LICENSE.txt with the font files.` : 'No licence file in the package: find it before you use the font.'}\nThe url() above is relative to your CSS file; change it if the CSS lives in another folder.`,
);
