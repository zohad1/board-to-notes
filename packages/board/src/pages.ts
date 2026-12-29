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
/** A page needs so much ink that no page before it had. */
const NEW = 0.05;

const inkOf = (strokes: Iterable<Stroke>) => {
  let all = 0;
  for (const { ink } of strokes) for (const one of ink) if (one) all += 1;
  return all;
};

const touch = (a: Stroke, b: Stroke) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

/** Sorts strokes into pages. Corrections disappear: a word that was wiped off alone was wrong. */
export function pagesOf(strokes: readonly Stroke[], end: number): Page[] {
  const pages: Page[] = [];
  const kept = new Set<Stroke>();
  const on = new Set<Stroke>();
  let wiped: Stroke[] = [];
  let last = 0;
  let from = 0;

  const close = (to: number) => {
    const all = [...on].sort((a, b) => a.born - b.born);
    const fresh = all.filter((stroke) => !kept.has(stroke));
    if (fresh.length && inkOf(fresh) >= NEW * inkOf(all)) {
      pages.push({ strokes: all, from, to });
      for (const stroke of all) kept.add(stroke);
      from = to;
    }
  };
  const settle = () => {
    if (!wiped.length) return;
    const share = inkOf(wiped) / inkOf(on);
    if (share >= ALL || (share >= LARGE && wiped.length >= WORD))
      close(Math.min(...wiped.map(({ gone }) => gone as number)));
    for (const stroke of wiped) on.delete(stroke);
    wiped = [];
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
  for (const stroke of [...strokes].sort((a, b) => a.born - b.born)) {
    const { born, left, top, height } = stroke;
    let line: Line = { strokes: [stroke], born, left, top, width: stroke.width, height };
    // A stroke can also close the gap between two lines that were apart until now.
    const others: Line[] = [];
    for (const one of lines) {
      if (belong(one, line, near)) line = joined(one, line);
      else others.push(one);
    }
    lines = [...others, line];
  }
  return lines.sort((a, b) => a.born - b.born);
}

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
