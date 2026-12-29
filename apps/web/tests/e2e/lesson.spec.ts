import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const noMistakes = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

test('a made-up lesson becomes a page, line by line', async ({ page }) => {
  await page.goto('/');
  await noMistakes(page);
  await page.getByRole('link', { name: 'Try it with a made-up lesson' }).click();
  await expect(page.getByRole('heading', { name: 'A made-up lesson.' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name of the lesson' })).toHaveValue(
    'Why is the sky blue?',
    { timeout: 100_000 },
  );
  await expect(page.getByRole('region', { name: 'Page 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Line / })).toHaveCount(7);
  await noMistakes(page);

  // Line 5 plays from its own time.
  const line = page.getByRole('button', { name: /^Line 5/ });
  await line.click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(line).toHaveAttribute('aria-current', 'true', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Speed 1. Change it.' }).click();
  await expect(page.getByRole('button', { name: 'Speed 1.5. Change it.' })).toBeVisible();

  // It gets a new name, and is there again later.
  await page.getByRole('textbox', { name: 'Name of the lesson' }).fill('Physics, blue sky');
  await page.getByRole('link', { name: 'All lessons' }).click();
  await page.reload();
  await page.getByRole('link', { name: /Physics, blue sky/ }).click();
  await expect(page.getByRole('button', { name: /^Line / })).toHaveCount(7);

  const download = page.waitForEvent('download');
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await page.getByRole('button', { name: 'Share as pictures' }).click();
  expect((await download).suggestedFilename()).toBe('Physics, blue sky 1.png');

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Yes, delete it for good' }).click();
  await expect(page.getByRole('link', { name: 'Film a lesson' })).toBeVisible();
  await expect(page.getByText('Physics, blue sky')).toBeHidden();
});

test('the camera and the microphone are recorded', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Film a lesson' }).click();
  const corner = page.getByRole('button', { name: /^Top left corner/ });
  // A camera can take a while to open.
  await expect(corner).toBeVisible({ timeout: 20_000 });
  await noMistakes(page);
  const before = await corner.boundingBox();
  await corner.focus();
  await page.keyboard.press('Shift+ArrowRight');
  expect((await corner.boundingBox())?.x).toBeGreaterThan((before?.x ?? 0) + 5);

  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'Writing with you.' })).toBeVisible();
  await expect(page.getByText('0:07')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'End of the lesson' }).click();
  await expect(page.getByRole('textbox', { name: 'Name of the lesson' })).toHaveValue('New lesson');
  // The sound can be played.
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByText('0:03', { exact: true })).toBeVisible({ timeout: 10_000 });
});

test('a film that already exists is read', async ({ page }) => {
  await page.goto('/');
  // A film of a white board with one line, made by the browser itself.
  const film = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [640, 360];
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
    const recorder = new MediaRecorder(canvas.captureStream(15), { videoBitsPerSecond: 4e6 });
    const pieces: Blob[] = [];
    recorder.ondataavailable = ({ data }) => pieces.push(data);
    recorder.start();
    const zero = performance.now();
    await new Promise<void>((done) => {
      const paint = () => {
        const time = performance.now() - zero;
        pen.fillStyle = `rgb(228 230 ${227 + (time % 2)})`;
        pen.fillRect(0, 0, 640, 360);
        pen.fillStyle = '#223';
        pen.font = '600 40px sans-serif';
        if (time > 9000) pen.fillText('E = mc2', 200, 180);
        if (time > 20_000) done();
        else setTimeout(paint, 60);
      };
      paint();
    });
    await new Promise((done) => {
      recorder.onstop = done;
      recorder.stop();
    });
    return [...new Uint8Array(await new Blob(pieces).arrayBuffer())];
  });
  const file = { name: 'Class 9 physics.webm', mimeType: 'video/webm', buffer: Buffer.from(film) };
  await page.getByLabel('Use a film you have').setInputFiles(file);
  await expect(page.getByRole('radio', { name: 'white' })).toBeChecked();
  await page.getByRole('button', { name: 'Make the notes' }).click();
  await expect(page.getByRole('textbox', { name: 'Name of the lesson' })).toHaveValue(
    'Class 9 physics',
    { timeout: 60_000 },
  );
  await expect(
    page.getByRole('button', { name: /^Line 1, written at 0:(08|09|10)/ }),
  ).toBeVisible();
});

test('a file that is no film is refused', async ({ page }) => {
  await page.goto('/');
  const file = { name: 'notes.mp4', mimeType: 'video/mp4', buffer: Buffer.from('nothing') };
  await page.getByLabel('Use a film you have').setInputFiles(file);
  await expect(page.getByRole('alert')).toContainText('This browser cannot open "notes.mp4".');
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.getByRole('link', { name: 'Film a lesson' })).toBeVisible();
});

test('without permission, it says what to do', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await page.goto('/#/film');
  await expect(page.getByRole('alert')).toContainText('The camera or the microphone is blocked.');
});

test('a lesson from another device says so', async ({ page }) => {
  await page.goto('/#/lesson/nothing');
  await expect(
    page.getByRole('heading', { name: 'This lesson is not on this device.' }),
  ).toBeVisible();
});
