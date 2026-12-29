import { linesOfLetter, WORDS } from './letters.ts';
import { emptyPicture, type Picture } from './picture.ts';

/** Lessons that never took place, to test the finder: a board, a teacher, their shadow, a sponge. */

type Dice = () => number;
export function diceOf(seed: number): Dice {
  let state = (seed * 2654435761) % 4294967296;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (dice: Dice, low: number, high: number) => low + (high - low) * dice();
const normal = (dice: Dice) =>
  Math.sqrt(-2 * Math.log(1 - dice())) * Math.cos(2 * Math.PI * dice());

type Colour = readonly [number, number, number];

/** A letter, or a line of a drawing. */
export interface Mark {
  points: readonly (readonly [number, number])[];
  colour: Colour;
  /** Seconds. */
  born: number;
  gone: number | null;
}

export interface Lesson {
  width: number;
  height: number;
  dark: boolean;
  /** Seconds. */
  length: number;
  marks: Mark[];
  /** Where the teacher stands, in pixels, for each half second. */
  places: number[];
  /** When the whole board was wiped, in seconds. */
  wipes: number[];
  /** Somebody touches the phone: from then on everything is some pixels to the side. */
  knock: { at: number; x: number; y: number } | null;
  /** When each line of a given text begins, in seconds. */
  starts: number[];
  seed: number;
}

export const SIZE = { width: 640, height: 352 };
const CHALK: readonly Colour[] = [
  [226, 228, 222],
  [232, 214, 120],
];
const PENS: readonly Colour[] = [
  [40, 44, 60],
  [36, 62, 150],
  [176, 40, 44],
];

/**
 * Writes line by line, draws a box now and then, wipes one word off, and later the whole board.
 * With a `text`, it writes that and is then over.
 */
export function lessonOf(seed: number, minutes = 5, text: readonly string[] = []): Lesson {
  const dice = diceOf(seed);
  const { width, height } = SIZE;
  const dark = dice() < 0.5;
  const colours = dark ? CHALK : PENS;
  let length = minutes * 60;
  const lines = text.map((line) => line.split(' '));
  const marks: Mark[] = [];
  const starts: number[] = [];
  const wipes: number[] = [];
  const pens: { at: number; x: number }[] = [];
  const line = between(dice, 25, 31);
  let [time, x, y, page] = [3, 24, 24, 0];
  let colour = colours[0] as Colour;
  let corrected = false;

  while (time < length - 12) {
    if (y > height - line - 14) {
      // The board is full. The teacher explains it, and then wipes it from left to right.
      time += between(dice, 14, 30);
      wipes.push(time);
      for (const mark of marks.slice(page)) {
        if (mark.gone !== null) continue;
        mark.gone = time + 9 * ((mark.points[0]?.[0] ?? 0) / width);
      }
      for (let i = 0; i <= 9; i++) pens.push({ at: time + i, x: (i / 9) * width });
      time += 12;
      page = marks.length;
      [x, y] = [24, 24];
      continue;
    }
    const first = marks.length;
    const words = lines[0];
    if (words && words.length === text[starts.length]?.split(' ').length) starts.push(time);
    const word = text.length
      ? (words?.shift() ?? '')
      : (WORDS[Math.floor(dice() * WORDS.length)] as string);
    if (text.length && !words) {
      length = Math.min(length, time + 25);
      break;
    }
    if (dice() < 0.12) colour = colours[Math.floor(dice() * colours.length)] as Colour;
    if (!text.length && dice() < 0.05 && x < width - 120) {
      const [w, h] = [between(dice, 50, 90), line * 0.7];
      const box = [
        [x, y],
        [x + w, y + 1],
        [x + w - 1, y + h],
        [x + 1, y + h],
        [x, y],
      ] as const;
      marks.push({ points: box, colour, born: time + 2, gone: null });
      pens.push({ at: time, x }, { at: time + 2, x: x + w });
      time += 3;
      x += w;
    } else {
      for (const letter of word) {
        const [w, h] = [between(dice, 7, 9), between(dice, 12, 15)];
        for (const points of linesOfLetter(letter)) {
          const shaky = points.map(
            ([u, v]) =>
              [x + u * w + 0.4 * normal(dice), y + 4 + v * h + 0.4 * normal(dice)] as const,
          );
          marks.push({ points: shaky, colour, born: time, gone: null });
        }
        pens.push({ at: time, x });
        time += between(dice, 0.35, 0.8);
        x += w + 4;
      }
    }
    if (!text.length && !corrected && marks.length > 25 && dice() < 0.1) {
      // A mistake. The word goes, and the next one is written in its place.
      corrected = true;
      time += 9;
      for (const mark of marks.slice(first)) mark.gone = time;
      x = Math.min(...marks.slice(first).flatMap(({ points }) => points.map(([left]) => left)));
      time += 6;
    } else x += between(dice, 9, 16);
    const done = text.length > 0 && !words?.length;
    if (done) lines.shift();
    if (done || x > width - 90) {
      x = 24 + between(dice, 0, 14);
      y += line;
      // Then they turn around and talk.
      time += dice() < 0.5 ? between(dice, 6, 22) : 1.5;
    }
  }

  const places: number[] = [];
  let [place, speed] = [width * 0.7, 0];
  let [next, wish] = [0, width / 2];
  for (let i = 0; i < length * 2; i++) {
    while ((pens[next]?.at ?? Number.POSITIVE_INFINITY) < i / 2) next += 1;
    const pen = pens[next];
    if (pen && pen.at - i / 2 < 3) wish = pen.x + 52;
    else if (dice() < 0.12) wish = between(dice, 40, width - 40);
    const step = Math.max(-26, Math.min(26, wish - place));
    speed = 0.6 * speed + 0.4 * step + 1.4 * normal(dice);
    place = Math.max(20, Math.min(width + 10, place + speed));
    places.push(place);
  }
  return { width, height, dark, length, marks, places, wipes, knock: null, starts, seed };
}

/** Calls back with each pixel near a line, and how much of it is covered. */
function trace(
  { points }: Mark,
  { width, height }: Lesson,
  thick: number,
  visit: (i: number, share: number) => void,
) {
  const shares = new Map<number, number>();
  for (let k = 1; k < points.length; k++) {
    const [ax, ay] = points[k - 1] as readonly [number, number];
    const [bx, by] = points[k] as readonly [number, number];
    const [dx, dy] = [bx - ax, by - ay];
    const long = dx * dx + dy * dy || 1;
    const reach = thick + 1;
    for (let y = Math.floor(Math.min(ay, by) - reach); y <= Math.max(ay, by) + reach; y++) {
      for (let x = Math.floor(Math.min(ax, bx) - reach); x <= Math.max(ax, bx) + reach; x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
        const share = thick / 2 + 0.5 - Math.hypot(x - ax - t * dx, y - ay - t * dy);
        const i = y * width + x;
        if (share > (shares.get(i) ?? 0)) shares.set(i, Math.min(1, share));
      }
    }
  }
  for (const [i, share] of shares) visit(i, share);
}

/** Pixels of a letter that are at least half covered. */
export function pixelsOf(mark: Mark, lesson: Lesson): number[] {
  const pixels: number[] = [];
  trace(mark, lesson, THICK, (i, share) => {
    if (share >= 0.5) pixels.push(i);
  });
  return pixels;
}
const THICK = 1.9;

interface Event {
  at: number;
  mark: Mark;
  came: boolean;
}

/** Films a lesson. Ask for the pictures in their order. */
export class LessonCamera {
  readonly #lesson: Lesson;
  readonly #dice: Dice;
  /** The board without anybody in front of it. */
  readonly #board: Float32Array;
  readonly #clean: Float32Array;
  readonly #cloth: Float32Array;
  readonly #skin: Colour;
  readonly #shirt: Colour;
  readonly #events: Event[];

  constructor(lesson: Lesson) {
    const { width, height, dark, marks, seed } = lesson;
    const dice = diceOf(seed + 9e5);
    this.#lesson = lesson;
    this.#dice = dice;
    const base: Colour = dark ? [58, 78, 62] : [226, 228, 226];
    const [side, down] = [between(dice, -0.3, 0.3), between(dice, 0, 0.2)];
    this.#clean = new Float32Array(width * height * 3);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const light = 1 - side * (x / width - 0.5) - down * (y / height);
        // Old chalk that was never quite wiped off.
        const dust = dark ? 5 * Math.sin(x / 47 + y / 91) * Math.sin(y / 37 - x / 160) : 0;
        for (const c of [0, 1, 2]) {
          this.#clean[(y * width + x) * 3 + c] = (base[c as 0] as number) * light + dust;
        }
      }
    }
    this.#board = this.#clean.slice();
    this.#cloth = Float32Array.from({ length: 64 * 64 }, () => between(dice, 0.75, 1.2));
    this.#skin = [between(dice, 110, 215), between(dice, 80, 160), between(dice, 60, 130)];
    this.#shirt = [between(dice, 25, 220), between(dice, 25, 220), between(dice, 25, 220)];
    this.#events = marks
      .flatMap((mark) => [
        { at: mark.born, mark, came: true },
        ...(mark.gone === null ? [] : [{ at: mark.gone, mark, came: false }]),
      ])
      .sort((a, b) => a.at - b.at);
  }

  /** `time` is in seconds. */
  picture(time: number): Picture {
    const lesson = this.#lesson;
    const { width, height } = lesson;
    while ((this.#events[0]?.at ?? Number.POSITIVE_INFINITY) <= time) {
      const { mark, came } = this.#events.shift() as Event;
      const strong = came ? between(this.#dice, 0.72, 0.95) : 0;
      trace(mark, lesson, came ? THICK : THICK + 1, (i, share) => {
        for (const c of [0, 1, 2]) {
          const k = i * 3 + c;
          // A sponge leaves a little.
          const under = (this.#clean[k] as number) * (came ? 1 : 0.985);
          this.#board[k] = came
            ? (this.#board[k] as number) * (1 - share * strong) +
              (mark.colour[c as 0] as number) * share * strong
            : under;
        }
      });
    }
    const step = Math.min(lesson.places.length - 1, Math.floor(time * 2));
    const place = lesson.places[step] as number;
    const nod = 3 * Math.sin(time * 1.9);
    const wave = Math.sin(time * 2.3) * 14;
    const bright = 1 + 0.03 * Math.sin(time / 7) + 0.005 * normal(this.#dice);
    const picture = emptyPicture(width, height);
    const { knock } = lesson;
    const [kx, ky] = knock && time >= knock.at ? [knock.x, knock.y] : [0, 0];
    for (let v = 0; v < height; v++) {
      for (let u = 0; u < width; u++) {
        const x = Math.min(width - 1, Math.max(0, u - kx));
        const y = Math.min(height - 1, Math.max(0, v - ky));
        const [i, to] = [y * width + x, (v * width + u) * 4];
        const [dx, tall] = [x - place, y / height];
        const head = (dx / 17) ** 2 + ((y - height * 0.3 - nod) / 23) ** 2 < 1;
        const body = tall > 0.36 && Math.abs(dx) < 34 * Math.min(1, (tall - 0.33) * 9);
        // One arm goes to the board.
        const along = (x - (place - 60)) / 46;
        const arm =
          along > 0 && along < 1 && Math.abs(y - height * (0.36 + 0.12 * along) - wave) < 7;
        const shade = tall > 0.2 ? 0.24 * Math.exp(-(((dx - 26) / 34) ** 2)) : 0;
        const cloth = this.#cloth[(y & 63) * 64 + ((x - Math.round(place)) & 63)] as number;
        for (const c of [0, 1, 2] as const) {
          const under = head
            ? this.#skin[c]
            : body || arm
              ? this.#shirt[c] * cloth
              : (this.#board[i * 3 + c] as number) * (1 - shade);
          const noise = 7 * (this.#dice() + this.#dice() - 1);
          picture.data[to + c] = under * bright + noise;
        }
        picture.data[to + 3] = 255;
      }
    }
    return picture;
  }
}
