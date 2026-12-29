import { beforeAll, describe, expect, it } from 'vitest';
import { InkFinder, linesOf, pagesOf } from '../src/index.ts';
import { LessonCamera, lessonOf, pixelsOf } from '../src/simulate.ts';

const TEXT = ['HEAT = ENERGY', 'IRON  450', 'WATER  4180'];

/** Films a lesson and returns what was found, with a map of the ink that is still there. */
function film(seed: number, knock: { at: number; x: number; y: number } | null) {
  const lesson = lessonOf(seed, 5, TEXT);
  lesson.knock = knock;
  const camera = new LessonCamera(lesson);
  const finder = new InkFinder(lesson.width, lesson.height, lesson.dark);
  for (let at = 0; at < lesson.length; at += 0.5) finder.look(camera.picture(at), at * 1000);
  const map = new Uint8Array(lesson.width * lesson.height);
  for (const { gone, left, top, width, ink } of finder.strokes) {
    if (gone !== null) continue;
    ink.forEach((value, k) => {
      if (value) map[(top + Math.floor(k / width)) * lesson.width + left + (k % width)] = 1;
    });
  }
  return { lesson, finder, map };
}

/** Share of the letters of which at least most is there. */
function readable({ lesson, map }: ReturnType<typeof film>) {
  const good = lesson.marks.filter((mark) => {
    const pixels = pixelsOf(mark, lesson);
    return pixels.filter((i) => map[i]).length > 0.7 * pixels.length;
  });
  return good.length / lesson.marks.length;
}

describe('a lesson with a teacher in front of the board', () => {
  let found: ReturnType<typeof film>;
  beforeAll(() => {
    found = film(14, null);
  }, 60_000);

  it('finds the writing', () => {
    expect(readable(found)).toBeGreaterThan(0.95);
  });

  it('finds nothing where nobody wrote', () => {
    const { lesson, map } = found;
    const written = new Uint8Array(map.length);
    for (const mark of lesson.marks) {
      for (const i of pixelsOf(mark, lesson)) {
        for (const y of [-2, -1, 0, 1, 2]) {
          written.fill(1, i + y * lesson.width - 2, i + y * lesson.width + 3);
        }
      }
    }
    const wrong = map.filter((one, i) => one && !written[i]).length;
    expect(wrong / map.filter(Boolean).length).toBeLessThan(0.02);
  });

  it('knows when each line was written', () => {
    const { lesson, finder } = found;
    const [page, ...more] = pagesOf(finder.strokes, lesson.length * 1000);
    expect(more).toEqual([]);
    const lines = linesOf(page?.strokes ?? [], lesson.width);
    expect(lines).toHaveLength(TEXT.length);
    lines.forEach(({ born }, i) => {
      expect(Math.abs(born / 1000 - (lesson.starts[i] as number))).toBeLessThan(5);
    });
  });
});

it('keeps the notes when somebody touches the phone', () => {
  const found = film(15, { at: 30, x: 9, y: -6 });
  expect(readable(found)).toBeGreaterThan(0.95);
  const { finder, lesson } = found;
  expect(pagesOf(finder.strokes, lesson.length * 1000)).toHaveLength(1);
}, 60_000);
