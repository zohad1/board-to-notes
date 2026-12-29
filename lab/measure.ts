import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { InkFinder, pagesOf, type Stroke } from '../packages/board/src/index.ts';
import { diceOf, LessonCamera, lessonOf, pixelsOf } from '../packages/board/src/simulate.ts';

/** Films lessons that never took place, and compares what was found with what was written. */
interface Result {
  seed: number;
  dark: boolean;
  /** Share of the writing that was found, and share of the found ink that was writing. */
  found: number;
  right: number;
  /** Pages that are complete, but a little to the side. */
  aside: number;
  /** Seconds between writing and the time that was found, for each letter. */
  late: number[];
  pages: number;
  truePages: number;
  /** Milliseconds for a picture. */
  cost: number;
}
interface Task {
  seed: number;
  minutes: number;
  knock: boolean;
}

/** Writing that was there for less is not expected: the teacher still stood in front of it. */
const SHORT = 25;

function measure({ seed, minutes, knock }: Task): Result {
  const lesson = lessonOf(seed, minutes);
  const { width, height, dark, marks, length } = lesson;
  const dice = diceOf(seed + 77);
  if (knock) {
    const side = () => (dice() < 0.5 ? -1 : 1) * Math.round(2 + 8 * dice());
    lesson.knock = { at: length * (0.35 + 0.3 * dice()), x: side(), y: side() };
  }
  const camera = new LessonCamera(lesson);
  const finder = new InkFinder(width, height, dark);
  let cost = 0;
  for (let i = 0; i < length * 2; i++) {
    const picture = camera.picture(i / 2);
    const start = performance.now();
    finder.look(picture, i * 500);
    cost += performance.now() - start;
  }

  const pixelsIn = ({ left, top, width: w, ink }: Stroke) => {
    const pixels: number[] = [];
    ink.forEach((value, k) => {
      if (value) pixels.push((top + Math.floor(k / w)) * width + left + (k % w));
    });
    return pixels;
  };
  /** The same pixels, and those next to them. */
  const around = (pixels: Iterable<number>) => {
    const all = new Set<number>();
    for (const i of pixels) {
      for (const y of [-width, 0, width]) for (const x of [-1, 0, 1]) all.add(i + y + x);
    }
    return all;
  };
  const strokes = finder.strokes.map((stroke) => {
    const pixels = pixelsIn(stroke);
    const to = (stroke.gone ?? length * 1000) / 1000;
    return { from: stroke.born / 1000, to, pixels, near: around(pixels), good: 0 };
  });

  // If the phone is touched while the board is empty, nobody can see that. Then the whole next page
  // is a little to the side, and that is no mistake.
  const pageOf = (time: number) => lesson.wipes.filter((wipe) => wipe <= time).length;
  const aside = new Set<number>();
  const { knock: touched } = lesson;
  const by = touched ? touched.y * width + touched.x : 0;
  if (touched) {
    for (let page = pageOf(touched.at); page <= lesson.wipes.length; page++) {
      const own = marks.filter(({ born }) => born > touched.at && pageOf(born) === page);
      const ink = new Set(
        strokes.flatMap(({ from, pixels }) => (pageOf(from) === page ? pixels : [])),
      );
      const fits = (to: number) =>
        own.reduce(
          (sum, one) => sum + pixelsOf(one, lesson).filter((i) => ink.has(i + to)).length,
          0,
        );
      if (fits(by) > fits(0)) aside.add(page);
    }
  }
  const placeOf = (mark: (typeof marks)[number]) => {
    const pixels = [...pixelsOf(mark, lesson)];
    const moved = touched && mark.born > touched.at && aside.has(pageOf(mark.born));
    return moved ? pixels.map((i) => i + by) : pixels;
  };

  let [all, hit] = [0, 0];
  const late: number[] = [];
  for (const mark of marks) {
    const pixels = placeOf(mark);
    const gone = mark.gone ?? length;
    const near = around(pixels);
    const same = strokes.filter(({ from, to }) => from < gone + 1 && to > mark.born - 1);
    for (const stroke of same) {
      for (const i of stroke.pixels) if (near.has(i)) stroke.good += 1;
    }
    if (gone - mark.born < SHORT) continue;
    all += pixels.length;
    hit += pixels.filter((i) => same.some((stroke) => stroke.near.has(i))).length;
    const own = same.filter((stroke) => pixels.some((i) => stroke.near.has(i)));
    if (own.length) late.push(Math.min(...own.map(({ from }) => from)) - mark.born);
  }
  // If the board is wiped just before the end, there is no new page.
  const stood = marks.filter(({ born, gone }) => (gone ?? length) - born >= SHORT);
  const truePages = new Set(stood.map(({ born }) => pageOf(born))).size;
  const ink = strokes.reduce((sum, { pixels }) => sum + pixels.length, 0);
  // A pixel can be near two letters, but it only counts once.
  const good = strokes.reduce((sum, one) => sum + Math.min(one.good, one.pixels.length), 0);
  return {
    seed,
    dark,
    found: hit / all,
    right: good / ink,
    aside: aside.size,
    late,
    pages: pagesOf(finder.strokes, length * 1000).length,
    truePages,
    cost: cost / (length * 2),
  };
}

if (isMainThread) {
  const [count, first, minutes] = [2, 3, 4].map((at) => Number(process.argv[at]));
  const knock = process.argv.includes('knock');
  const seeds = Array.from({ length: count || 12 }, (_, i) => (first || 1) + i);
  const results: Result[] = [];
  const work = async () => {
    const worker = new Worker(new URL(import.meta.url));
    for (let seed = seeds.shift(); seed !== undefined; seed = seeds.shift()) {
      worker.postMessage({ seed, minutes: minutes || 12, knock } satisfies Task);
      results.push(await new Promise<Result>((done) => worker.once('message', done)));
    }
    await worker.terminate();
  };
  await Promise.all(Array.from({ length: 6 }, work));
  results.sort((a, b) => a.seed - b.seed);
  const part = (value: number) => `${(value * 100).toFixed(1)}%`;
  const at = (values: number[], share: number) =>
    `${([...values].sort((a, b) => a - b)[Math.floor(values.length * share)] ?? 0).toFixed(1)} s`;
  console.log(
    '| Lesson | Board | Found | Right | Late: half / nine of ten | Pages | To the side | ms |',
  );
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of results) {
    const cells = [
      r.seed,
      r.dark ? 'black' : 'white',
      part(r.found),
      part(r.right),
      `${at(r.late, 0.5)} / ${at(r.late, 0.9)}`,
      `${r.pages} of ${r.truePages}`,
      r.aside,
      r.cost.toFixed(0),
    ];
    console.log(`| ${cells.join(' | ')} |`);
  }
} else {
  parentPort?.on('message', (task: Task) => parentPort?.postMessage(measure(task)));
}
