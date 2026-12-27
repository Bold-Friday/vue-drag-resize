import { expect, test, type Locator, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const area = (page: Page, name: string) => page.locator(`[data-test=${name}]`);

/** Left, top, width and height inside the area, in whole pixels. Measured at once: the page may still be scrolling. */
async function boxIn(parent: Locator, block: Locator) {
  return block.evaluate((el, area) => {
    const [outer, inner] = [area!.getBoundingClientRect(), el.getBoundingClientRect()];
    return [inner.x - outer.x, inner.y - outer.y, inner.width, inner.height].map(Math.round);
  }, await parent.elementHandle());
}

async function dragBy(page: Page, target: Locator, dx: number, dy: number, release = true) {
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  if (release) await page.mouse.up();
}

/**
 * The first press on an inactive block shows the handles, and one of them is right under the pointer. The click still belongs to
 * what was pressed. The numbers are the center of the button in a block of 200 x 120.
 */
async function pressUnderHandles(page: Page, press: (x: number, y: number) => Promise<void>) {
  const pressCenter = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    await press(box.x + box.width / 2, box.y + box.height / 2);
  };
  const block = area(page, 'corners').locator('.vdr');
  const button = area(page, 'corner-button');
  for (const [name, x, y] of [
    ['6 pixels from the corner', 6, 6],
    ['10 pixels from the corner', 10, 10],
    ['16 pixels from the corner', 16, 16],
    ['26 pixels from the corner', 26, 26],
    ['6 pixels from the middle of a side', 6, 60],
    ['at the side, away from the handles', 46, 6],
  ] as const) {
    await page.reload();
    await area(page, 'corners').scrollIntoViewIfNeeded();
    await button.evaluate((el, [x, y]) => Object.assign(el.style, { left: `${x - 6}px`, top: `${y - 6}px` }), [x, y] as const);
    await pressCenter(button);
    await expect(block, name).toHaveClass(/active vdr--active/);
    await expect(button, name).toHaveText('1');
  }
  await page.reload();
  await area(page, 'corners').scrollIntoViewIfNeeded();
  await pressCenter(area(page, 'corner-link'));
  await expect(page).toHaveURL(/#corner$/);
  await page.reload();
  await area(page, 'corners').scrollIntoViewIfNeeded();
  await pressCenter(area(page, 'corner-checkbox'));
  await expect(area(page, 'corner-checkbox')).toBeChecked();
}

test('drags a block by its text, without selecting it', async ({ page }) => {
  const block = area(page, 'basic').locator('.vdr');
  await dragBy(page, block, 60, 40);
  expect(await boxIn(area(page, 'basic'), block)).toEqual([80, 60, 200, 100]);
  await expect(area(page, 'model')).toHaveText('80 60 200 100');
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
});

test('resizes by a handle, 10 pixels away from its center', async ({ page }) => {
  const block = area(page, 'basic').locator('.vdr');
  await block.click();
  const box = (await block.boundingBox())!;
  await page.mouse.move(box.x + box.width + 10, box.y + box.height + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 50, box.y + box.height + 30, { steps: 5 });
  await page.mouse.up();
  await expect(area(page, 'model')).toHaveText('20 20 240 120');
});

test('a field takes focus and text, and its text can be selected with the mouse', async ({ page }) => {
  const input = area(page, 'input');
  await input.click();
  await page.keyboard.type('hello');
  await page.keyboard.press('ArrowLeft');
  await expect(input).toHaveValue('hello');
  const box = (await input.boundingBox())!;
  // Below the press area of the corner handle, which takes 12 pixels inside the block.
  await page.mouse.move(box.x + 60, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 2, box.y + 15, { steps: 5 });
  await page.mouse.up();
  expect(await input.evaluate((el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!)).toBeGreaterThan(3);
  expect(await boxIn(area(page, 'content'), area(page, 'content').locator('.vdr'))).toEqual([20, 10, 260, 170]);
});

test('a button is clicked without a movement and is not clicked after a drag', async ({ page }) => {
  const button = area(page, 'button');
  await button.click();
  await expect(button).toHaveText('Button 1');
  await dragBy(page, button, 30, 20);
  expect(await boxIn(area(page, 'content'), area(page, 'content').locator('.vdr'))).toEqual([50, 30, 260, 170]);
  await expect(button).toHaveText('Button 1');
  await button.click();
  await expect(button).toHaveText('Button 2');
});

test('the press that selects a block clicks what is under a handle, the next one takes the handle', async ({ page }) => {
  await pressUnderHandles(page, (x, y) => page.mouse.click(x, y));
  // The last press was on the bottom left corner. The handle there works at once, from the same place.
  const block = area(page, 'corners').locator('.vdr');
  await dragBy(page, area(page, 'corner-checkbox'), -20, 10);
  expect(await boxIn(area(page, 'corners'), block)).toEqual([30, 40, 220, 130]);
  await expect(area(page, 'corner-checkbox')).toBeChecked();
});

test('a block can be dragged by a link and by a picture', async ({ page }) => {
  const block = area(page, 'content').locator('.vdr');
  await dragBy(page, area(page, 'link'), 30, 10);
  await dragBy(page, area(page, 'picture'), 20, 5);
  expect(await boxIn(area(page, 'content'), block)).toEqual([70, 25, 260, 170]);
  await expect(area(page, 'link')).toHaveText('Link 0');
  expect(page.url()).not.toContain('#link');
  await area(page, 'link').click();
  await expect(area(page, 'link')).toHaveText('Link 1');
});

test('keyboard: Tab, arrows, resizing on a handle, Escape, announcement', async ({ page }) => {
  const block = area(page, 'basic').locator('.vdr');
  await page.keyboard.press('Tab');
  await expect(block).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(area(page, 'model')).toHaveText('21 30 200 100');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Resize from bottom right' })).toBeFocused();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(area(page, 'model')).toHaveText('21 30 210 100');
  await expect(block.locator('[aria-live]')).toHaveText('x 21, y 30, width 210, height 100');
  await page.keyboard.press('Escape');
  await expect(area(page, 'model')).toHaveText('20 20 200 100');
});

test('the end event of a key has the height of the text after it has wrapped', async ({ page }) => {
  const block = area(page, 'auto').locator('.vdr');
  await block.click();
  const before = await boxIn(area(page, 'auto'), block);
  await block.locator('.vdr-stick-mr').focus();
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(area(page, 'log')).toContainText('resizestop');
  const after = await boxIn(area(page, 'auto'), block);
  expect(after[3]).toBeGreaterThan(before[3]!);
  await expect(area(page, 'log')).toHaveText(new RegExp(`^resizestop ${after.join(' ')}`));
});

test('a block whose text shows x: one arrow key at the edge gives one end and a few updates', async ({ page }) => {
  const block = area(page, 'shows-x').locator('.vdr');
  await block.click();
  await block.press('ArrowRight');
  await expect(area(page, 'log')).toContainText('dragstop');
  // Many frames, so that the observer of the size has its say.
  await page.evaluate(() => new Promise<void>((resolve) => {
    let frames = 30;
    const next = () => (--frames ? requestAnimationFrame(next) : resolve());
    next();
  }));
  const updates = (await area(page, 'shown-updates').textContent())!.split(' ').map(Number);
  expect(updates).toHaveLength(2);
  expect(updates[0]).toBe(100);
  expect(updates[1]).toBeLessThan(100);
  expect((await area(page, 'log').textContent())!.match(/dragstop/g)).toHaveLength(1);
  const [left, , width] = await boxIn(area(page, 'shows-x'), block);
  expect(left).toBe(updates[1]);
  await expect(area(page, 'log')).toContainText(`dragstop ${left} 20 ${width} 30`);
  expect(left! + width!).toBeLessThanOrEqual(130);
});

test('auto size: a shorter text and a new place in one update, at the right and at the bottom edge', async ({ page }) => {
  const parent = area(page, 'edge');
  const place = async () => (await boxIn(parent, parent.locator('.vdr'))).slice(0, 2);
  await area(page, 'edge-right').click();
  await expect(area(page, 'edge-model')).toHaveText('300 0');
  expect(await place()).toEqual([300, 0]);
  await area(page, 'edge-tall').click();
  await expect(area(page, 'edge-model')).toHaveText('0 0');
  await area(page, 'edge-bottom').click();
  await expect(area(page, 'edge-model')).toHaveText('0 170');
  expect(await place()).toEqual([0, 170]);
});

test('auto size: a return to auto at the right edge does not count with the old width', async ({ page }) => {
  const parent = area(page, 'edge');
  await area(page, 'edge-number').click();
  await area(page, 'edge-auto').click();
  await expect(parent.locator('.vdr-content')).toHaveAttribute('style', /width: auto/);
  await expect(area(page, 'edge-model')).toHaveText('300 0');
  expect((await boxIn(parent, parent.locator('.vdr'))).slice(0, 2)).toEqual([300, 0]);
});

test('Escape in the middle of a drag returns the block', async ({ page }) => {
  await dragBy(page, area(page, 'basic').locator('.vdr'), 70, 30, false);
  await expect(area(page, 'model')).toHaveText('90 50 200 100');
  await page.keyboard.press('Escape');
  await expect(area(page, 'model')).toHaveText('20 20 200 100');
  await page.mouse.move(600, 600);
  await page.mouse.up();
  await expect(area(page, 'model')).toHaveText('20 20 200 100');
});

test('the limits follow the size of the parent', async ({ page }) => {
  const parent = area(page, 'limited');
  const block = parent.locator('.vdr');
  await dragBy(page, block, 900, 900);
  expect(await boxIn(parent, block)).toEqual([260, 120, 100, 80]);
  await parent.evaluate((el) => (el.style.width = '200px'));
  await expect.poll(() => boxIn(parent, block)).toEqual([100, 120, 100, 80]);

  // An auto height is limited too, and comes back when there is room.
  const low = area(page, 'low');
  const text = low.locator('.vdr');
  expect(await boxIn(low, text)).toEqual([0, 0, 120, 60]);
  await dragBy(page, text, 30, 30);
  expect(await boxIn(low, text)).toEqual([30, 0, 120, 60]);
  await low.evaluate((el) => (el.style.height = '400px'));
  await expect.poll(async () => (await boxIn(low, text))[3]).toBeGreaterThan(80);
  expect((await boxIn(low, text))[3]).toBeLessThan(400);
});

test('press areas of a 50 x 50 block do not overlap and leave the middle free; the page keeps its styles', async ({ page }) => {
  const inner = area(page, 'nested').locator('.inner');
  await inner.click();
  const hits = await inner.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const at = (x: number, y: number) => document.elementFromPoint(box.x + x, box.y + y)!.className;
    return [at(0, 0), at(11, 11), at(-11, -11), at(14, 0), at(25, 25), at(36, 0), at(50, 25)].map(
      (name) => /vdr-stick-(\w\w)/.exec(name)?.[1] ?? 'body',
    );
  });
  expect(hits).toEqual(['tl', 'tl', 'tl', 'tm', 'body', 'tm', 'mr']);

  // Handles of 32 pixels do not fit: they are reduced to the distance between their centers.
  const measure = (el: HTMLElement, { size, scale }: { size: string; scale: string }) => {
    for (const stick of el.querySelectorAll<HTMLElement>('.vdr-stick')) {
      stick.style.setProperty('--vdr-handle-size', size);
      stick.style.setProperty('--vdr-scale-x', scale);
      stick.style.setProperty('--vdr-scale-y', scale);
    }
    const boxes = [...el.querySelectorAll('.vdr-stick')].map((stick) => stick.getBoundingClientRect());
    const overlaps = boxes.filter((a, i) =>
      boxes.some((b, j) => j > i && a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top),
    );
    return { sizes: [...new Set(boxes.flatMap(({ width, height }) => [width, height]))], overlaps: overlaps.length };
  };
  expect(await inner.evaluate(measure, { size: '32px', scale: '1' })).toEqual({ sizes: [25], overlaps: 0 });
  // The same with the usual size in a parent reduced to a quarter, measured before the scale: 8 / 0.25 = 32.
  expect(await inner.evaluate(measure, { size: '8px', scale: '0.25' })).toEqual({ sizes: [25], overlaps: 0 });
  const auto = area(page, 'auto').locator('.vdr');
  const before = await boxIn(area(page, 'auto'), auto);
  await dragBy(page, auto, 150, 0);
  expect(await boxIn(area(page, 'auto'), auto)).toEqual([before[0]! + 150, ...before.slice(1)]);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 700 } });

  test('a finger drags a block, scrolls the page over the body of a block with dragHandle, and taps a button', async ({ page }) => {
    const client = await page.context().newCDPSession(page);
    const swipe = async (target: Locator, dx: number, dy: number) => {
      await target.scrollIntoViewIfNeeded();
      const box = (await target.boundingBox())!;
      const [x, y] = [box.x + 30, box.y + box.height / 2];
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      await send('touchStart', [{ x, y }]);
      for (let i = 1; i <= 8; i++) await send('touchMove', [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }]);
      await send('touchEnd', []);
      // Chrome on Linux sends no click for a tap in the same moment after a swipe, on a page without the library too.
      await page.waitForTimeout(500);
    };
    const scroll = () => page.evaluate(() => scrollY);

    await swipe(area(page, 'basic').locator('.vdr'), 40, 48);
    await expect(area(page, 'model')).toHaveText('60 68 200 100');
    expect(await scroll()).toBe(0);

    await area(page, 'button').tap();
    await expect(area(page, 'button')).toHaveText('Button 1');
    await area(page, 'link').tap();
    await expect(area(page, 'link')).toHaveText('Link 1');
    await area(page, 'checkbox').tap();
    await expect(area(page, 'checkbox')).toBeChecked();

    const parent = area(page, 'handle');
    await parent.scrollIntoViewIfNeeded();
    const before = await scroll();
    await swipe(parent.locator('.bar'), 24, 32);
    expect(await boxIn(parent, parent.locator('.vdr'))).toEqual([44, 52, 200, 120]);
    expect(await scroll()).toBe(before);
    await swipe(parent.locator('p'), 0, -80);
    await expect.poll(scroll).toBeGreaterThan(before + 30);
    expect(await boxIn(parent, parent.locator('.vdr'))).toEqual([44, 52, 200, 120]);
  });

  test('the tap that selects a block clicks what is under a handle, then a finger takes the handle', async ({ page }) => {
    await pressUnderHandles(page, (x, y) => page.touchscreen.tap(x, y));
    const block = area(page, 'corners').locator('.vdr');
    const box = (await area(page, 'corner-checkbox').boundingBox())!;
    const [x, y] = [box.x + 6, box.y + 6];
    const client = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await send('touchStart', [{ x, y }]);
    for (let i = 1; i <= 5; i++) await send('touchMove', [{ x: x - 4 * i, y: y + 2 * i }]);
    await send('touchEnd', []);
    expect(await boxIn(area(page, 'corners'), block)).toEqual([30, 40, 220, 130]);
    await expect(area(page, 'corner-checkbox')).toBeChecked();
  });

  /** Fingers on a block that is not selected, no click, then a finger pulls the bottom right handle by 24 and 16 pixels. */
  for (const [name, prevented, fingers] of [
    ['two fingers', '', [[85, 60], [150, 60]]],
    ['a finger while another one is already outside the block', '', [[150, 150], [85, 60]]],
    ['a prevented touchstart', 'touchstart', [[85, 60]]],
    ['a prevented touchend', 'touchend', [[85, 60]]],
  ] as const) {
    test(`a touch without a click gives the handles back at once: ${name}`, async ({ page }) => {
      const parent = area(page, 'corners');
      await parent.scrollIntoViewIfNeeded();
      const block = parent.locator('.vdr');
      const { x, y } = (await block.boundingBox())!;
      await block.evaluate((el, prevented) => {
        document.addEventListener('click', () => (document.title = 'clicked'), true);
        if (prevented) el.addEventListener(prevented, (event) => event.preventDefault(), { passive: false, once: true });
      }, prevented);
      const client = await page.context().newCDPSession(page);
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: (readonly [number, number])[]) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([dx, dy], id) => ({ x: x + dx, y: y + dy, id })) });
      for (let count = 1; count <= fingers.length; count++) await send('touchStart', fingers.slice(0, count));
      await send('touchEnd', []);
      await expect(block).toHaveClass(/vdr--active/);
      await page.waitForTimeout(100); // less than the wait for a late click
      await send('touchStart', [[199, 119]]);
      for (let i = 1; i <= 4; i++) await send('touchMove', [[199 + 6 * i, 119 + 4 * i]]);
      await send('touchEnd', []);
      expect(await boxIn(parent, block)).toEqual([50, 40, 224, 136]);
      expect(await page.title()).not.toBe('clicked');
    });
  }

  test('a click made by code during the tap does not take the click of the finger', async ({ page }) => {
    const button = area(page, 'corner-button');
    await button.scrollIntoViewIfNeeded();
    await button.evaluate((el) => {
      const other = document.body.appendChild(document.createElement('button'));
      el.addEventListener('pointerup', () => other.click());
    });
    const box = (await button.boundingBox())!;
    await page.touchscreen.tap(box.x + 6, box.y + 6);
    await expect(button).toHaveText('1');
  });
});
