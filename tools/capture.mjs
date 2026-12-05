// Development screenshot capture for the four EMBERFALL scenes. Starts from game/serve.ts on
// http://127.0.0.1:8080 and writes 1280x800 PNGs to /tmp/emberfall-shots/. The JPEGs in
// screenshots/ are converted from those PNGs by tools/to-jpg.py.
import { mkdirSync } from 'node:fs';

// playwright-core is a development dependency of the workspace, not of the game. Point
// PLAYWRIGHT_CORE at its index.mjs if it lives somewhere else.
const playwright = process.env.PLAYWRIGHT_CORE ?? new URL('../../node_modules/playwright-core/index.mjs', import.meta.url).href;
const { chromium } = await import(playwright);

const outDir = '/tmp/emberfall-shots';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--font-render-hinting=none'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
page.on('pageerror', (error) => console.error('pageerror:', error.message));
page.on('console', (message) => {
  if (message.type() === 'error') console.error('console:', message.text());
});

const scenes = [
  ['cover', '1-cover'],
  ['play', '2-play'],
  ['scan', '3-scan'],
  ['end', '4-end'],
];

for (const [name, file] of scenes) {
  await page.goto(`http://127.0.0.1:8080/?shot=${name}&seed=11`, { waitUntil: 'load' });
  await page.waitForFunction('window.__shotReady === true', null, { timeout: 20000 });
  await page.screenshot({ path: `${outDir}/${file}.png` });
  console.log(`captured ${file}.png`);
}

await browser.close();
