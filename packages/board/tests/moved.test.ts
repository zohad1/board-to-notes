import { expect, it } from 'vitest';
import { emptyPicture, InkFinder } from '../src/index.ts';

const [WIDTH, HEIGHT] = [480, 256];
const LEFT = 60;
const LONG = 300;

/** Long lines on a board without a teacher. A sponge comes from the left and takes them away. */
function pictureOf(rows: readonly number[], by: { x: number; y: number }, wiped = 0) {
  const picture = emptyPicture(WIDTH, HEIGHT);
  picture.data.fill(225);
  for (const row of rows) {
    for (let y = row + by.y; y < row + by.y + 3; y++) {
      const [from, to] = [LEFT + by.x + wiped, LEFT + by.x + LONG].map((x) => (y * WIDTH + x) * 4);
      for (let k = from as number; k < (to as number); k += 4) picture.data.fill(40, k, k + 3);
    }
  }
  return picture;
}

it('still knows where the board is when it is wiped after somebody touched the phone', () => {
  const finder = new InkFinder(WIDTH, HEIGHT, false);
  const still = { x: 0, y: 0 };
  const by = { x: 7, y: -4 };
  const old = [40, 73, 101, 137];
  const fresh = [55, 88, 121];
  let at = 0;
  const show = (seconds: number, ...what: Parameters<typeof pictureOf>) => {
    const picture = pictureOf(...what);
    for (let i = 0; i < seconds * 2; i++) {
      at += 500;
      finder.look(picture, at);
    }
  };
  const here = () => finder.strokes.filter(({ gone }) => gone === null);

  show(15, [], still);
  show(20, old, still);
  expect(here()).toHaveLength(old.length);
  show(20, old, by);
  expect(finder.strokes).toHaveLength(old.length);
  expect(here()).toHaveLength(old.length);

  for (let wiped = 0; wiped < LONG; wiped += 10) show(1, old, by, wiped);
  show(20, [], by);
  expect(here()).toEqual([]);
  show(20, fresh, by);
  expect(here().map(({ top }) => top)).toEqual(fresh);
  expect(here().map(({ left }) => left)).toEqual(fresh.map(() => LEFT));
});
