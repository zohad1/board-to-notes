import { describe, expect, it } from 'vitest';
import { linesOf, pagesOf, type Stroke } from '../src/index.ts';

let id = 0;
const stroke = (left: number, top: number, born: number, gone: number | null = null): Stroke => ({
  id: ++id,
  born,
  gone,
  left,
  top,
  width: 10,
  height: 14,
  ink: new Uint8Array(140).fill(255),
  colour: [20, 20, 20],
});
const row = (top: number, from: number, gone: number | null = null) =>
  Array.from({ length: 10 }, (_, i) => stroke(20 + i * 14, top, from + i * 500, gone));

describe('pages', () => {
  it('makes one page of a board that was never wiped', () => {
    const strokes = [...row(10, 0), ...row(40, 20_000)];
    expect(pagesOf(strokes, 60_000)).toMatchObject([{ from: 0, to: 60_000 }]);
  });

  it('starts a new page when the board is wiped', () => {
    const strokes = [...row(10, 0, 40_000), ...row(40, 20_000, 42_000), ...row(10, 50_000)];
    const pages = pagesOf(strokes, 90_000);
    expect(pages.map((page) => page.strokes.length)).toEqual([20, 10]);
    expect(pages[0]?.to).toBe(40_000);
  });

  it('shows again what was left on the board', () => {
    const wiped = [...row(40, 10_000, 40_000), ...row(70, 20_000, 41_000)];
    const pages = pagesOf([...row(10, 0), ...wiped, ...row(40, 60_000)], 90_000);
    expect(pages.map((page) => page.strokes.length)).toEqual([30, 20]);
  });

  it('makes one page of a wipe that somebody hides in part', () => {
    const first = [...row(10, 0, 40_000), ...row(40, 10_000, 40_000)];
    const late = [...row(70, 20_000, 75_000), ...row(100, 25_000, 80_000)];
    // They write in the place that is free, while they still stand in front of the old lines.
    const next = [...row(10, 50_000), ...row(40, 90_000)];
    const pages = pagesOf([...first, ...late, ...next], 120_000);
    expect(pages.map((page) => page.strokes.length)).toEqual([40, 20]);
  });

  it('leaves specks of the old page behind, but not the dot of an i', () => {
    const dot = (left: number, top: number) => ({
      ...stroke(left, top, 1000),
      width: 2,
      height: 2,
      ink: new Uint8Array(4).fill(255),
    });
    const stays = [stroke(20, 10, 0), dot(24, 5)];
    const wiped = [...row(40, 5000, 40_000), ...row(70, 9000, 41_000)];
    const pages = pagesOf([...stays, ...wiped, dot(100, 45), ...row(100, 70_000)], 90_000);
    expect(pages.map((page) => page.strokes.length)).toEqual([23, 12]);
  });

  it('has no line for a speck on the empty board', () => {
    const speck = {
      ...stroke(300, 200, 5000),
      width: 2,
      height: 2,
      ink: new Uint8Array(4).fill(9),
    };
    expect(pagesOf([...row(10, 0), speck], 60_000)[0]?.strokes).toHaveLength(10);
  });

  it('forgets a word that was wrong', () => {
    const wrong = [stroke(200, 10, 6000, 12_000), stroke(214, 10, 6500, 12_000)];
    const strokes = [...row(10, 0), ...wrong, ...row(40, 40_000)];
    const pages = pagesOf(strokes, 60_000);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.strokes).toHaveLength(20);
  });

  it('does not take what a sponge left over for a new page', () => {
    const wiped = [...row(10, 0, 40_000), ...row(40, 10_000, 48_000)];
    const left = [...row(10, 41_000, 47_000)];
    const pages = pagesOf([...wiped, ...left, ...row(10, 60_000)], 90_000);
    expect(pages.map((page) => page.strokes.length)).toEqual([20, 10]);
  });

  it('keeps the first line together when one word of it is corrected', () => {
    const first = Array.from({ length: 8 }, (_, i) => stroke(20 + i * 14, 10, i * 500));
    const wrong = Array.from({ length: 7 }, (_, i) => stroke(150 + i * 14, 10, 5000, 20_000));
    expect(pagesOf([...first, ...wrong, ...row(40, 30_000)], 60_000)).toHaveLength(1);
  });

  it('is empty without writing', () => {
    expect(pagesOf([], 60_000)).toEqual([]);
  });
});

describe('lines', () => {
  it('groups what is next to each other, from top to bottom in time', () => {
    const lines = linesOf([...row(40, 20_000), ...row(10, 0)], 640);
    expect(lines.map(({ born, top }) => [born, top])).toEqual([
      [0, 10],
      [20_000, 40],
    ]);
    expect(lines[0]).toMatchObject({ left: 20, width: 136, height: 14 });
  });

  it('joins two parts when the gap between them is filled', () => {
    const [left, middle, right] = [stroke(10, 10, 0), stroke(60, 10, 9000), stroke(110, 10, 1000)];
    expect(linesOf([left, right], 640)).toHaveLength(2);
    expect(linesOf([left, middle, right], 640)).toHaveLength(1);
  });

  it('puts a dot into the nearest line, and does not change that line', () => {
    const dot = { ...stroke(48, 33, 100), width: 2, height: 2, ink: new Uint8Array(4).fill(255) };
    const lines = linesOf([...row(10, 5000), ...row(40, 20_000), dot], 640);
    expect(lines.map(({ strokes }) => strokes.length)).toEqual([10, 11]);
    expect(lines[1]).toMatchObject({ born: 20_000, top: 40, height: 14 });
  });

  it('keeps two columns apart', () => {
    expect(linesOf([...row(10, 0), stroke(400, 10, 9000)], 640)).toHaveLength(2);
  });
});
