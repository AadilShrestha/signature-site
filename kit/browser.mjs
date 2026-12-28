// Opens the Chrome, Edge or Chromium already on this computer. Set CHROME to the full path of another one.
import fs from 'node:fs';
import os from 'node:os';
import puppeteer from 'puppeteer-core';
const home = os.homedir(),
  local = process.env.LOCALAPPDATA || '';
const spots = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  `${local}/Google/Chrome/Application/chrome.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  `${home}/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`,
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
];
export const browserPath = () => {
  const set = process.env.CHROME;
  if (set && !fs.existsSync(set)) throw new Error(`CHROME is set to ${set}, but there is no file there.`);
  const found = set || spots.find((p) => fs.existsSync(p));
  if (!found)
    throw new Error('No Chrome, Edge or Chromium found. Install one, or set CHROME to its full path.');
  return found;
};
// Edge on Windows otherwise closes and starts itself again, and the connection is lost
export const edgeFlag = () => (/edge/i.test(browserPath()) ? ['--edge-skip-compat-layer-relaunch'] : []);
// the extra flag lets 3D scenes draw on computers without a graphics card
const launch = (args = []) =>
  puppeteer.launch({
    executablePath: browserPath(),
    headless: true,
    args: ['--enable-unsafe-swiftshader', ...edgeFlag(), ...args],
  });
// Starts a browser. When KIT_BROWSER is set, by check-all, it opens tabs in that one instead: lighter for the computer
export const open = async (args = []) => {
  if (!process.env.KIT_BROWSER) return launch(args);
  const b = await puppeteer.connect({ browserWSEndpoint: process.env.KIT_BROWSER }),
    mine = [],
    make = b.createBrowserContext.bind(b);
  b.createBrowserContext = async (...a) => {
    const c = await make(...a);
    mine.push(c);
    return c;
  };
  b.newPage = async () => (await b.createBrowserContext()).newPage();
  b.close = async () => {
    await Promise.all(mine.map((c) => c.close().catch(() => {})));
    await b.disconnect();
  };
  return b;
};
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const limit = (ms) =>
  setTimeout(() => {
    console.log('TIMEOUT');
    process.exit(1);
  }, ms).unref();
export const withQuery = (url, extra) => {
  const u = new URL(url);
  for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  return u.href;
};
