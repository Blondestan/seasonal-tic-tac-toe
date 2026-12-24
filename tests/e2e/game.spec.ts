import { type Page, expect, test } from '@playwright/test';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;

const cell = (page: Page, number: number) => page.locator('.cell').nth(number - 1);
const status = (page: Page) => page.locator('#status');

async function goOutside(page: Page, opponent: 'easy' | 'unbeatable' | 'friend'): Promise<void> {
  await page.locator(`input[value=${opponent}]`).check();
  await page.locator('#begin').click();
  await expect(page.locator('#scroll')).toBeHidden();
}

/** Collects script errors and blocked content, which must never happen. */
function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  return problems;
}

for (const season of SEASONS) {
  test(`plays a full round in ${season}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.goto(`/?season=${season}`);
    await expect(page.locator('html')).toHaveAttribute('data-season', season);
    await expect(page.locator('html')).not.toHaveClass(/flat/);
    await goOutside(page, 'friend');
    for (const number of [1, 4, 2, 5, 3]) await cell(page, number).click();
    await expect(status(page)).toHaveText('Player 1 wins this round.');
    await expect(page.locator('#score')).toHaveText('Player 1 1, Player 2 0, draws 0');

    await page.locator('#again').click();
    await expect(status(page)).toContainText('Player 2, place');
    expect(problems).toEqual([]);
  });
}

test('the computer answers, and ignores clicks while it thinks', async ({ page }) => {
  await page.goto('/?season=spring');
  await goOutside(page, 'unbeatable');
  await page.evaluate(() => {
    const cells = document.querySelectorAll<HTMLButtonElement>('.cell');
    cells.forEach((button) => button.click());
  });
  await expect(status(page)).toHaveText(/^Rabbit took row \d, column \d\. Your turn\.$/);
  await expect(page.locator('.cell', { hasText: 'X' })).toHaveCount(1);
  await expect(page.locator('.cell', { hasText: 'O' })).toHaveCount(1);
});

test('changing the opponent cancels a move the computer was about to make', async ({ page }) => {
  await page.goto('/?season=spring');
  await goOutside(page, 'unbeatable');
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('.cell')?.click();
    document.querySelector<HTMLButtonElement>('#open-scroll')?.click();
  });
  await goOutside(page, 'friend');
  await page.waitForTimeout(1000);
  await expect(page.locator('.cell', { hasText: /X|O/ })).toHaveCount(0);
  await expect(status(page)).toContainText('Player 1, place');
});

test('plays with the keyboard alone', async ({ page }) => {
  await page.goto('/?season=winter');
  await expect(page.locator('#begin')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#scroll')).toBeHidden();
  await cell(page, 1).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(cell(page, 5)).toHaveAccessibleName('row 2, column 2, candy canes');
});

test('clicking beside the scroll, or Escape, goes outside', async ({ page }) => {
  await page.goto('/?season=autumn');
  await page.mouse.click(5, 300);
  await expect(page.locator('#scroll')).toBeHidden();
  await page.locator('#open-scroll').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#scroll')).toBeHidden();
});

test('leaving at once with Escape does not wipe the first move', async ({ page }) => {
  await page.goto('/?season=spring');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('#scroll')).toBeHidden();
  await cell(page, 5).click();
  await expect(status(page)).toContainText('Rabbit took');
  await expect(cell(page, 5)).toHaveText('X');
});

test('a double click or a held Enter on "Play again" does nothing more', async ({ page }) => {
  await page.goto('/?season=spring');
  await goOutside(page, 'friend');
  const winRound = async (moves: number[]) => {
    for (const number of moves) await cell(page, number).click();
  };
  await winRound([1, 4, 2, 5, 3]);
  const box = await page.locator('#again').boundingBox();
  if (!box) throw new Error('"Play again" is not visible');
  await page.mouse.dblclick(box.x + box.width * 0.8, box.y + box.height / 2);
  await expect(status(page)).toContainText('Player 2, place');
  await expect(page.locator('#scroll')).toBeHidden();

  await winRound([1, 4, 2, 5, 3]);
  await page.locator('#again').focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(status(page)).toContainText('Player 1, place');
  await expect(page.locator('.cell', { hasText: /X|O/ })).toHaveCount(0);
});

for (const { timezoneId, season, title } of [
  { timezoneId: 'Europe/Zagreb', season: 'winter', title: 'Tic-tac-toe in the snow' },
  { timezoneId: 'Australia/Sydney', season: 'summer', title: 'Tic-tac-toe on the high seas' },
]) {
  test.describe(`in December in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test(`auto means ${season}, and another season can still be chosen`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-12-24T10:00:00Z'));
      await page.goto('/');
      const current = page.locator('.seasons [aria-current]');
      await expect(page).toHaveTitle(title);
      await expect(current).toHaveText(`Auto (${season})`);

      await page.getByRole('link', { name: 'Autumn' }).click();
      await expect(page).toHaveTitle('Tic-tac-toe at the harvest');
      await expect(current).toHaveText('Autumn');

      await page.getByRole('link', { name: 'Auto' }).click();
      await expect(page).toHaveTitle(title);
      await expect(current).toHaveText(`Auto (${season})`);
    });
  });
}

for (const { address, light } of [
  { address: '/?season=winter&time=17:30', light: 'night' },
  { address: '/?season=summer&time=17:30', light: 'day' },
  { address: '/?season=autumn&time=nonsense', light: 'day' },
]) {
  test(`the light at ${address} is ${light}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.clock.setFixedTime(new Date(2026, 9, 10, 12));
    await page.goto(address);
    await expect(page.locator('html')).toHaveAttribute('data-light', light);
    await goOutside(page, 'friend');
    await cell(page, 5).click();
    await expect(cell(page, 5)).toHaveText('X');
    expect(problems).toEqual([]);
  });
}

test('turns to night while the page stays open, and keeps the round', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.clock.install({ time: new Date(2026, 11, 24, 13) });
  await page.goto('/?season=winter');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-light', 'day');
  await goOutside(page, 'friend');
  await cell(page, 5).click();
  await page.clock.setSystemTime(new Date(2026, 11, 24, 20));
  await expect(root).toHaveAttribute('data-light', 'night', { timeout: 25_000 });
  await cell(page, 1).click();
  await expect(cell(page, 5)).toHaveText('X');
  await expect(cell(page, 1)).toHaveText('O');
  expect(problems).toEqual([]);
});

test('keeps a previewed time when the season changes', async ({ page }) => {
  await page.goto('/?season=spring&time=22:00');
  await page.getByRole('link', { name: 'Autumn' }).click();
  await expect(page).toHaveURL(/season=autumn&time=22:00$/);
  await expect(page.locator('html')).toHaveAttribute('data-light', 'night');
});

test('links back to the main page, and shows no ring on hover', async ({ page }) => {
  await page.goto('/?season=spring');
  await goOutside(page, 'friend');
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#home')).toHaveAttribute('href', 'https://blondestan.github.io/');
  await cell(page, 5).hover();
  await expect(cell(page, 5)).toHaveCSS('box-shadow', 'none');
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });

  test('tapping leaves no coloured overlay', async ({ page }) => {
    await page.goto('/?season=spring');
    for (const selector of ['.cell', '#begin', '#open-scroll', '#home', '.seasons a', '#scroll label']) {
      await expect(page.locator(selector).first()).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    }
    await page.locator('#begin').tap();
    await expect(page.locator('#scroll')).toBeHidden();
    await cell(page, 5).tap();
    await expect(cell(page, 5)).toHaveText('X');
  });
});

test('a hostile address cannot inject anything', async ({ page }) => {
  const problems = watchForProblems(page);
  const attack = encodeURIComponent('"><img src=x onerror=document.title="hacked">');
  await page.goto(`/?season=${attack}&layout=${attack}#${attack}`);
  await expect(page.locator('html')).toHaveAttribute('data-season', /^(spring|summer|autumn|winter)$/);
  await expect(page.locator('img')).toHaveCount(0);
  await expect(page).toHaveTitle(/^Tic-tac-toe/);
  expect(problems).toEqual([]);
});

test('the content security policy blocks injected scripts and outside requests', async ({ page }) => {
  await page.goto('/?season=spring');
  const result = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "hacked"';
    document.head.append(script);
    const request = await fetch('/favicon.svg').then(
      () => 'allowed',
      () => 'blocked',
    );
    return { title: document.title, request };
  });
  expect(result).toEqual({ title: 'Tic-tac-toe in the meadow', request: 'blocked' });
});

test('only talks to its own host and stores nothing', async ({ page, context }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).host !== '127.0.0.1:4173') outside.push(request.url());
  });
  await page.goto('/?season=summer');
  await goOutside(page, 'easy');
  await cell(page, 5).click();
  expect(outside).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('works inside the sandboxed frame that the personal page uses', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.route('**/host', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<iframe sandbox="allow-scripts" src="/?season=summer" style="width:600px;height:440px"></iframe>',
    }),
  );
  await page.goto('/host');
  const game = page.frameLocator('iframe');
  await game.locator('#begin').click();
  await expect(game.locator('#scroll')).toBeHidden();
  await expect(game.locator('#home')).toBeHidden();
  await game.locator('.cell').nth(4).click();
  await expect(game.locator('.cell').nth(4)).toHaveText('X');
  // Browsers note that a framed page may not take the focus by itself. That is fine here.
  expect(problems.filter((problem) => !/focus/i.test(problem))).toEqual([]);
});

for (const viewport of [
  { width: 740, height: 340 },
  { width: 320, height: 568 },
]) {
  test(`becomes a plain board without 3D at ${viewport.width} by ${viewport.height}`, async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.setViewportSize(viewport);
    await page.goto('/?season=spring');
    await expect(page.locator('html')).toHaveClass(/flat/);
    await goOutside(page, 'friend');
    // Corners of the middle cells are where the sign and the buttons once covered the board.
    await cell(page, 2).click({ position: { x: 5, y: 5 } });
    await expect(cell(page, 2)).toHaveText('X');
    const { height = 0 } = (await cell(page, 8).boundingBox()) ?? {};
    await cell(page, 8).click({ position: { x: 5, y: height - 5 } });
    await expect(cell(page, 8)).toHaveText('O');
  });
}

test('keeps the round going on a plain board when 3D stops midway', async ({ page }) => {
  await page.goto('/?season=spring');
  await goOutside(page, 'friend');
  await cell(page, 1).click();
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(page.locator('html')).toHaveClass(/flat/);
  await expect(cell(page, 1)).toHaveText('X');
  const sizes = await page.locator('.cell').evaluateAll((cells) => cells.map((item) => item.clientWidth));
  expect(new Set(sizes).size).toBe(1);
  for (const number of [4, 2, 5, 3]) await cell(page, number).click();
  await expect(status(page)).toHaveText('Player 1 wins this round.');
  await expect(page.locator('.winning')).toHaveCount(3);
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 740, height: 340 },
]) {
  test(`fits a ${viewport.width} by ${viewport.height} screen`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/?season=winter');
    await page.locator('#begin').click();
    await expect(page.locator('#scroll')).toBeHidden();
    for (const number of [1, 3, 7, 9]) await expect(cell(page, number)).toBeInViewport({ ratio: 1 });
    await cell(page, 7).click();
    await expect(cell(page, 7)).toHaveText('X');
  });
}
