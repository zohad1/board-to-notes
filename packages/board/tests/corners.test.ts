import { expect, it } from 'vitest';
import {
  type Corners,
  emptyPicture,
  Flattener,
  Straightener,
  shapeOf,
  viewOf,
} from '../src/index.ts';

const SLANTED: Corners = [
  { x: 12, y: 8 },
  { x: 88, y: 16 },
  { x: 92, y: 60 },
  { x: 6, y: 70 },
];

it('puts the corners of the board where they belong', () => {
  const [a, b, c, d, e, f, g, h] = viewOf(SLANTED, 200, 100) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const at = (x: number, y: number) => {
    const w = g * x + h * y + 1;
    return { x: (a * x + b * y + c) / w, y: (d * x + e * y + f) / w };
  };
  for (const [i, [x, y]] of [
    [0, 0] as const,
    [200, 0] as const,
    [200, 100] as const,
    [0, 100] as const,
  ].entries()) {
    expect(at(x, y).x).toBeCloseTo(SLANTED[i]?.x as number, 6);
    expect(at(x, y).y).toBeCloseTo(SLANTED[i]?.y as number, 6);
  }
});

it('refuses corners on one line', () => {
  const line = [0, 1, 2, 3].map((x) => ({ x, y: x })) as unknown as Corners;
  expect(() => viewOf(line, 200, 100)).toThrow();
});

it('only shows what is between the corners', () => {
  const camera = emptyPicture(100, 80);
  camera.data.fill(255);
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 100; x++) {
      const inside = x > 10 && x < 90 && y > 10 && y < 60;
      camera.data.fill(inside ? 90 : 0, (y * 100 + x) * 4, (y * 100 + x) * 4 + 3);
    }
  }
  const corners: Corners = [
    { x: 12, y: 12 },
    { x: 88, y: 12 },
    { x: 88, y: 58 },
    { x: 12, y: 58 },
  ];
  const board = new Straightener(corners, 64, 32).straighten(camera);
  expect(new Set(board.data)).toEqual(new Set([90, 255]));
});

it('knows if a board is wide', () => {
  expect(shapeOf(SLANTED)).toBeGreaterThan(1.3);
});

it('takes light and shadow away, but not a line', () => {
  const [width, height] = [128, 64];
  const grey = new Uint8Array(width * height).map((_, i) => 80 + (i % width));
  for (let y = 10; y < 50; y++) grey[y * width + 60] = 70;
  const flat = new Flattener(width, height).flatten(grey, new Uint8Array(width * height));
  expect(flat[30 * width + 20]).toBeGreaterThan(124);
  expect(flat[30 * width + 110]).toBeLessThan(132);
  expect(flat[30 * width + 60]).toBeLessThan(80);
});
