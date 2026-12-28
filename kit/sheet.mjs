// node sheet.mjs out.jpg frame1.jpg frame2.jpg ...   puts frames side by side in one picture
import { open } from './browser.mjs';
import { sheet } from './page-tools.mjs';
const [out, ...frames] = process.argv.slice(2);
if (!frames.length) {
  console.log('node sheet.mjs <out.jpg> <frame.jpg> [frame.jpg ...]');
  process.exit(1);
}
const b = await open();
await sheet(b, out, frames);
await b.close();
console.log(out);
