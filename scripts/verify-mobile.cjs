/**
 * Optional end-to-end layout check. Serve the app with npm run preview, install
 * Playwright in a scratch workspace and pass its module path as PLAYWRIGHT_MODULE.
 * PLAYWRIGHT_CHROMIUM_PATH can point at a system/headless Chromium executable.
 * Usage: node scripts/verify-mobile.cjs http://localhost:4173/
 */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

async function fit(page, selector, controls, label) {
  const outside = await page.locator(selector).evaluate((root, selectors) => {
    const { height, width } = window.visualViewport;
    return selectors.flatMap((query) => {
      const node = root.querySelector(query);
      if (!node) return [`missing ${query}`];
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.y >= -1 && r.x >= -1 && r.bottom <= height + 1 && r.right <= width + 1
        ? [] : [{ query, box: r.toJSON(), viewport: { width, height } }];
    });
  }, controls);
  assert.deepEqual(outside, [], label);
}

(async () => {
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const [width, height, keyboard] of [[320, 568, 260], [375, 667, 315], [393, 852, 360], [844, 390, 0], [768, 1024, 0], [1366, 768, 0]]) {
      const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      // Keep the chosen starters deterministic so a responsive failure is reproducible.
      await p.addInitScript(() => { Math.random = () => 0.42; });
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
      await p.getByRole('navigation', { name: 'Main menu' }).waitFor({ timeout: 90_000 });
      await fit(p, '.menu', ['.menu-top', '.menu-action.primary', '.menu-actions li:last-child button', '.menu-foot a'], 'Home fits');
      await p.getByRole('button', { name: /^start run/i }).click();
      const setup = p.getByRole('dialog');
      await setup.waitFor();
      await setup.locator('[data-mode="deathwish"]').click();
      await fit(p, '.run-setup', ['select, .topic-button', '.setup-start', '.setup-reward', '[data-mode="deathwish"]'], 'Setup fits');
      assert.equal(await setup.evaluate(el => el.scrollHeight - el.clientHeight), 0, 'No Setup scroll');
      await setup.locator('.collection-link').click();
      await p.locator('.tile-collection[open]').waitFor();
      assert.equal(await p.locator('.binder button').count(), 23);
      await fit(p, '.tile-collection', ['header button', '.binder button:first-child'], 'Collection fits');
      await p.keyboard.press('Escape');
      await p.locator('.tile-collection').waitFor({ state: 'hidden' });
      await setup.waitFor();
      await setup.getByRole('button', { name: /^start run/i }).click();
      await p.locator('.game-root h1').waitFor();
      const core = ['h1', '#answer', 'button[type=submit]', '.game-hud-side', '.game-payout', '.tile-goal', '.foil'];
      await fit(p, '.game-root', core, 'Gameplay fits');
      await p.locator('#answer').focus();
      if (keyboard) {
        await p.setViewportSize({ width, height: keyboard });
        await p.locator('.game-root[data-short="true"]').waitFor();
        await fit(p, '.game-root', core, 'Keyboard-sized gameplay fits');
      }
      const clipped = await p.locator('.game-prompt').evaluate(el => el.scrollHeight - el.clientHeight);
      assert(clipped <= 1, `Clue clips by ${clipped}px at ${width}×${keyboard}`);
      await p.getByRole('button', { name: 'Give up', exact: true }).click();
      await p.setViewportSize({ width, height });
      await p.locator('.atlas-break').waitFor();
      await fit(p, '.atlas', ['.atlas-actions .primary', '.atlas-actions button:last-of-type'], 'Results actions fit');
      await p.locator('.review-link').first().click();
      await p.getByRole('searchbox').fill('zzzzzzzzzzzz');
      await p.getByText('No match in this list.').waitFor();
      await p.getByRole('searchbox').fill('');
      await p.locator('summary').first().click();
      await p.locator('.book-detail').first().waitFor();
      await p.locator('.book-close').click();
      await p.locator('.atlas-actions').waitFor();
      console.log(`${width}×${height}${keyboard ? ', keyboard-sized height ' + keyboard : ''}: passed`);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
