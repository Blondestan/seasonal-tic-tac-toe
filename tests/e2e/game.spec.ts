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
  await expect(status(page)).toHaveText('Your turn. Pick a spot.');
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
  await expect(cell(page, 5)).toHaveAccessibleName('Row 2, column 2, candy canes');
});

test('clicking beside the scroll, or Escape, goes outside', async ({ page }) => {
  await page.goto('/?season=autumn');
  await page.mouse.click(5, 300);
  await expect(page.locator('#scroll')).toBeHidden();
  await page.locator('#open-scroll').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#scroll')).toBeHidden();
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
  await game.locator('.cell').nth(4).click();
  await expect(game.locator('.cell').nth(4)).toHaveText('X');
  // Browsers note that a framed page may not take the focus by itself. That is fine here.
  expect(problems.filter((problem) => !/focus/i.test(problem))).toEqual([]);
});

test('becomes a plain board when 3D is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/?season=spring');
  await expect(page.locator('html')).toHaveClass(/flat/);
  await goOutside(page, 'friend');
  await cell(page, 9).click();
  await expect(cell(page, 9)).toHaveText('X');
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
