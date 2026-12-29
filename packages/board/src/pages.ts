import type { Stroke } from './ink.ts';

/** What was on the board together, before a large part of it was wiped off. */
export interface Page {
  strokes: Stroke[];
  from: number;
  to: number;
}

/** After so long without wiping, the wiping is over. */
const PAUSE = 20_000;
/** Less than this part of the ink is a correction, and not a new page. */
const LARGE = 0.35;
/** Fewer pieces of ink than this are a word, and not a page, unless nearly everything is gone. */
const WORD = 12;
const ALL = 0.8;
/** Ink that was there for less is not writing, but what a sponge left over. */
const SHORT = 12_000;
/** Pixels. A smaller piece that is far from all writing is only a speck. */
const SPECK = 12;
/** A page needs so much ink that no page before it had. */
const NEW = 0.05;

const inkOf = (strokes: Iterable<Stroke>) => {
  let all = 0;
  for (const { ink } of strokes) for (const one of ink) if (one) all += 1;
  return all;
};

const touch = (a: Stroke, b: Stroke, near = 0) =>
  a.left < b.left + b.width + near &&
  b.left < a.left + a.width + near &&
  a.top < b.top + b.height + near &&
  b.top < a.top + a.height + near;

const isSmall = (stroke: Stroke) => inkOf([stroke]) < SPECK;

/** Small pieces that belong to nothing. The dot of an i stays with its letter. */
function specksOf(strokes: readonly Stroke[]): Set<Stroke> {
  const small = strokes.filter(isSmall);
  const letters = strokes.filter((stroke) => !isSmall(stroke));
  return new Set(small.filter((one) => !letters.some((letter) => touch(letter, one, SPECK))));
}

/** Sorts strokes into pages. Corrections disappear: a word that was wiped off alone was wrong. */
export function pagesOf(strokes: readonly Stroke[], end: number): Page[] {
  const pages: Page[] = [];
  const kept = new Set<Stroke>();
  const on = new Set<Stroke>();
  let wiped: Stroke[] = [];
  let last = 0;
  let from = 0;

  const close = (to: number) => {
    const specks = specksOf([...on]);
    const all = [...on].filter((one) => !specks.has(one)).sort((a, b) => a.born - b.born);
    const fresh = all.filter((stroke) => !kept.has(stroke));
    if (fresh.length && inkOf(fresh) >= NEW * inkOf(all)) {
      pages.push({ strokes: all, from, to });
      for (const stroke of all) kept.add(stroke);
      from = to;
    }
  };
  const settle = () => {
    if (!wiped.length) return;
    // What is on a page already cannot be lost. The old ink often goes later than the first new word
    // comes, because somebody stands in front of it.
    const lost = wiped.filter((stroke) => !kept.has(stroke));
    const share = inkOf(lost) / inkOf([...on].filter((stroke) => !kept.has(stroke)));
    if (share >= ALL || (share >= LARGE && lost.length >= WORD))
      close(Math.min(...wiped.map(({ gone }) => gone as number)));
    for (const stroke of wiped) on.delete(stroke);
    wiped = [];
    // Specks of the old page stay behind, too.
    const old = [...on].filter((stroke) => kept.has(stroke));
    for (const speck of specksOf(old)) on.delete(speck);
  };

  const events = strokes.flatMap((stroke) => {
    if (stroke.gone !== null && stroke.gone - stroke.born < SHORT) return [];
    const came = { at: stroke.born, stroke, came: true };
    return stroke.gone === null ? [came] : [came, { at: stroke.gone, stroke, came: false }];
  });
  events.sort((a, b) => a.at - b.at || Number(a.came) - Number(b.came));
  for (const { at, stroke, came } of events) {
    if (wiped.length && at - last > PAUSE) settle();
    if (came) {
      // Somebody already writes where something was wiped off.
      if (wiped.some((old) => touch(old, stroke))) settle();
      on.add(stroke);
    } else {
      wiped.push(stroke);
      last = at;
    }
  }
  settle();
  close(end);
  return pages;
}

/** Strokes that were written next to each other, such as a line of text. */
export interface Line {
  strokes: Stroke[];
  born: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Groups the strokes of a page, in the order in which they were written. */
export function linesOf(strokes: readonly Stroke[], width: number): Line[] {
  const near = width * 0.08;
  let lines: Line[] = [];
  const small = strokes.filter(isSmall);
  const letters = strokes.filter((stroke) => !isSmall(stroke));
  for (const stroke of letters.sort((a, b) => a.born - b.born)) {
    let line = lineOf(stroke);
    // A stroke can also close the gap between two lines that were apart until now.
    const others: Line[] = [];
    for (const one of lines) {
      if (belong(one, line, near)) line = joined(one, line);
      else others.push(one);
    }
    lines = [...others, line];
  }
  // A dot is above or below its letter. It belongs to the line, but changes nothing about it.
  for (const dot of small) {
    const near = lines
      .filter((line) => line.strokes.some((one) => touch(one, dot, SPECK)))
      .sort((a, b) => gapTo(a, dot) - gapTo(b, dot))[0];
    if (near) near.strokes.push(dot);
    else lines.push(lineOf(dot));
  }
  return lines.sort((a, b) => a.born - b.born);
}

/** Pixels up or down from a line to a dot. */
const gapTo = (line: Line, { top, height }: Stroke) =>
  Math.max(line.top - top - height, top - line.top - line.height);

const lineOf = (stroke: Stroke): Line => {
  const { born, left, top, width, height } = stroke;
  return { strokes: [stroke], born, left, top, width, height };
};

/** Next to each other, and at the same height? */
function belong(a: Line, b: Line, near: number): boolean {
  const shared = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  const apart = Math.max(a.left, b.left) - Math.min(a.left + a.width, b.left + b.width);
  return shared > 0.5 * Math.min(a.height, b.height) && apart < near;
}

function joined(a: Line, b: Line): Line {
  const [left, top] = [Math.min(a.left, b.left), Math.min(a.top, b.top)];
  return {
    strokes: [...a.strokes, ...b.strokes],
    born: Math.min(a.born, b.born),
    left,
    top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  };
}
