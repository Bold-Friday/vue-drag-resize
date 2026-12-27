/** What the examples promise and only a real layout can show. The page of one example is `/?example=<name>`. */
import { expect, test } from '@playwright/test';

test('headless: the handle is at the corner of the picture, not of the caption', async ({ page }) => {
  await page.goto('/?example=headless');
  await page.locator('.frame').click();
  const [picture, corner] = [(await page.locator('.picture').boundingBox())!, (await page.locator('.corner').boundingBox())!];
  expect([corner.x + corner.width / 2, corner.y + corner.height / 2]).toEqual([picture.x + picture.width, picture.y + picture.height]);
});

test('dashboard: the dots of the background are on the lines of the grid', async ({ page }) => {
  await page.goto('/?example=dashboard');
  const { position, size } = await page.locator('.board').evaluate((el) => {
    const style = getComputedStyle(el);
    return { position: parseFloat(style.backgroundPositionX), size: parseFloat(style.backgroundSize) };
  });
  expect(size).toBe(20);
  expect(Math.abs((position + size / 2) % size)).toBe(0);
});

test('crop: a tall picture is not stretched, and the result has what was in the box', async ({ page }) => {
  await page.goto('/?example=crop');
  // 600 x 1200: the upper half is blue, the lower one is red.
  const tall =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1200"><rect width="600" height="1200" fill="#00f"/>' +
        '<rect y="600" width="600" height="600" fill="#f00"/></svg>',
    );
  const picture = page.locator('.stage img');
  await picture.evaluate(async (el: HTMLImageElement, src) => {
    el.src = src;
    await el.decode();
  }, tall);
  const shown = (await picture.boundingBox())!;
  expect([shown.width, shown.height]).toEqual([480, 960]);
  // The box is 180 high. From 40 to 400: its middle is then at 490, just below the border of the colors at 480.
  const box = (await page.locator('.vdr').boundingBox())!;
  await page.mouse.move(box.x + 120, box.y + 90);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 90 + 360, { steps: 5 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Crop' }).click();
  const result = await page.getByAltText('Cropped picture').evaluate(async (el: HTMLImageElement) => {
    await el.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: el.naturalWidth, height: el.naturalHeight });
    const context = canvas.getContext('2d')!;
    context.drawImage(el, 0, 0);
    const color = (y: number) => [...context.getImageData(10, y, 1, 1).data.slice(0, 3)];
    return { size: [canvas.width, canvas.height], above: color(96), below: color(104) };
  });
  // The scale is 600 / 480 = 1.25, the border of the colors is (480 - 400) * 1.25 = 100 pixels from the top.
  expect(result).toEqual({ size: [300, 225], above: [0, 0, 255], below: [255, 0, 0] });
});

test('toolbar: a real click on the button outside deletes the selected note', async ({ page }) => {
  await page.goto('/?example=toolbar');
  await page.getByText('Second note').click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.vdr')).toHaveCount(1);
  await expect(page.locator('.vdr')).toContainText('First note');
});
