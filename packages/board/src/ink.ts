import { CELL, CoverFinder } from './cover.ts';
import { Flattener, type Picture, toGrey } from './picture.ts';

/** Something that was written in one go, as far as the camera could see. */
export interface Stroke {
  id: number;
  /** Milliseconds since the beginning of the lesson. */
  born: number;
  /** When it was wiped off, or null. */
  gone: number | null;
  left: number;
  top: number;
  width: number;
  height: number;
  /** How strong the ink is at each pixel of this rectangle, from 0 to 255. */
  ink: Uint8Array;
  colour: [number, number, number];
}

/** Pictures that are kept, and how many of them a pixel has to be seen in. */
const KEPT = 20;
const LOOKS = 9;
const ENOUGH = 6;
/** Writing is looked for after so many pictures. */
const EVERY = 4;
/** 128 is the board. Ink is darker: surely at the first number, and around it up to the second. */
const SURE = 109;
const MAYBE = 117;
/** A pixel that changes by more is not writing, but somebody's sleeve. */
const CALM = 26;
/** A knock can move the picture by so many pixels. */
const REACH = 24;
/** Smaller specks are dust, if they are not a part of something that was already found. */
const SPECK = 10;
const PART = 3;

/** One picture, and which squares had somebody in front of them. */
interface Look {
  at: number;
  flat: Uint8Array;
  covered: Uint8Array;
}

/** Finds writing on a board that somebody stands in front of. Give it two pictures a second. */
export class InkFinder {
  readonly width: number;
  readonly height: number;
  readonly strokes: Stroke[] = [];
  readonly #dark: boolean;
  readonly #cover: CoverFinder;
  readonly #flattener: Flattener;
  readonly #grey: Uint8Array;
  readonly #past: Look[] = [];
  /** The number of the stroke at each pixel, or 0. */
  readonly #owner: Int32Array;
  readonly #middle: Uint8Array;
  readonly #state: Uint8Array;
  /** When each square was last seen without somebody in front, before the pictures that are kept. */
  readonly #clear: Float64Array;
  #count = 0;
  /** How far the picture is from where it was at the beginning, and how dark ink usually is. */
  #moved = { x: 0, y: 0 };
  #usual = SURE;

  constructor(width: number, height: number, dark: boolean) {
    this.width = width;
    this.height = height;
    this.#dark = dark;
    this.#cover = new CoverFinder(width, height, dark);
    this.#flattener = new Flattener(width, height);
    this.#grey = new Uint8Array(width * height);
    this.#owner = new Int32Array(width * height);
    this.#middle = new Uint8Array(width * height);
    this.#state = new Uint8Array(width * height);
    this.#clear = new Float64Array(this.#cover.covered.length).fill(Number.NEGATIVE_INFINITY);
  }

  get cover() {
    return this.#cover;
  }

  /** Returns true if strokes came or went. */
  look(picture: Picture, at: number): boolean {
    const oldest = this.#past.length === KEPT ? this.#past.shift() : undefined;
    oldest?.covered.forEach((covered, i) => {
      if (!covered) this.#clear[i] = oldest.at;
    });
    const flat = oldest?.flat ?? new Uint8Array(this.width * this.height);
    this.#flattener.flatten(toGrey(picture, this.#grey), flat);
    // From here on, ink is always darker than the board.
    if (this.#dark)
      for (let i = 0; i < flat.length; i++) flat[i] = Math.max(0, 256 - (flat[i] as number));
    const covered = this.#around(this.#cover.look(picture.data, at));
    this.#steady(flat, covered);
    this.#moveBack(flat, covered);
    this.#past.push({ at, flat, covered });
    this.#count += 1;
    if (this.#past.length < ENOUGH || this.#count % EVERY) return false;
    this.#compare();
    const went = this.#wipe(at);
    return this.#write(picture) || went;
  }

  /**
   * At the edge of somebody a square is half board and half sleeve, and looks free. If they stand
   * still, the sleeve looks like ink. So the squares next to somebody are hidden, too.
   */
  #around(covered: Uint8Array): Uint8Array {
    const { columns, rows } = this.#cover;
    const wide = new Uint8Array(covered.length);
    covered.forEach((one, i) => {
      if (!one) return;
      const [column, row] = [i % columns, Math.floor(i / columns)];
      for (let v = Math.max(0, row - 1); v <= Math.min(rows - 1, row + 1); v++) {
        for (let u = Math.max(0, column - 1); u <= Math.min(columns - 1, column + 1); u++) {
          wide[v * columns + u] = 1;
        }
      }
    });
    return wide;
  }

  /**
   * Somebody touches the phone, and everything is a little to the side. Then this looks for the
   * place where the known ink is dark again.
   */
  #steady(flat: Uint8Array, covered: Uint8Array) {
    const { width, height } = this;
    const { columns, rows } = this.#cover;
    const places: number[] = [];
    for (const { id, gone, left, top, width: w, ink } of this.strokes) {
      if (gone !== null) continue;
      const step = 3 + (id % 3);
      for (let k = id % step; k < ink.length; k += step) {
        if ((ink[k] as number) < 160) continue;
        const [x, y] = [left + (k % w), top + Math.floor(k / w)];
        if (x < REACH || y < REACH || x >= width - REACH || y >= height - REACH) continue;
        const [column, row] = [Math.floor(x / CELL), Math.floor(y / CELL)];
        if (column >= columns || row >= rows || covered[row * columns + column]) continue;
        places.push(y * width + x);
      }
    }
    if (places.length < 150) return;
    const every = Math.ceil(places.length / 700);
    const some = places.filter((_, i) => i % every === 0);
    const lightAt = (x: number, y: number) => {
      const by = y * width + x;
      let sum = 0;
      for (const i of some) sum += Math.min(128, flat[i + by] as number);
      return sum / some.length;
    };
    let { x, y } = this.#moved;
    const here = lightAt(x, y);
    let best = here;
    if (here > this.#usual + 6) {
      // First everywhere in steps, then around the best place.
      for (const [reach, step] of [
        [REACH, 2],
        [2, 1],
      ] as const) {
        const middle = { x, y };
        for (let v = -reach; v <= reach; v += step) {
          for (let u = -reach; u <= reach; u += step) {
            const [tx, ty] = reach === REACH ? [u, v] : [middle.x + u, middle.y + v];
            if (Math.abs(tx) > REACH || Math.abs(ty) > REACH) continue;
            const light = lightAt(tx, ty);
            if (light < best) [best, x, y] = [light, tx, ty];
          }
        }
      }
      // Ink also gets lighter while it is wiped off. Only a place where all of it is back is right.
      if (best - this.#usual < (here - this.#usual) * 0.3) this.#moved = { x, y };
    } else this.#usual += (Math.min(here, SURE) - this.#usual) * 0.1;
  }

  /** Moves a picture back to where the board was at the beginning. */
  #moveBack(flat: Uint8Array, covered: Uint8Array) {
    const { width, height } = this;
    const { x, y } = this.#moved;
    if (x === 0 && y === 0) return;
    const { columns, rows } = this.#cover;
    const was = covered.slice();
    for (let row = 0, i = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++, i++) {
        // This square was behind somebody if any part of it was. Outside of the picture, too.
        const [left, top] = [column * CELL + x, row * CELL + y];
        const [right, bottom] = [left + CELL - 1, top + CELL - 1];
        let hidden = left < 0 || top < 0 || right >= columns * CELL || bottom >= rows * CELL;
        for (const v of [top, bottom]) {
          for (const u of [left, right]) {
            if (!hidden) hidden = was[Math.floor(v / CELL) * columns + Math.floor(u / CELL)] === 1;
          }
        }
        covered[i] = hidden ? 1 : 0;
      }
    }
    const from = flat.slice();
    flat.fill(128);
    for (let v = Math.max(0, -y); v < Math.min(height, height - y); v++) {
      const start = (v + y) * width;
      const [first, last] = [Math.max(0, x), Math.min(width, width + x)];
      flat.set(from.subarray(start + first, start + last), v * width + first - x);
    }
  }

  /** The usual value of each pixel, from the pictures in which nobody stood in front of it. */
  #compare() {
    const { columns, rows } = this.#cover;
    const [width, middle, state] = [this.width, this.#middle, this.#state];
    state.fill(0);
    const values = new Uint8Array(LOOKS);
    for (let cell = 0; cell < columns * rows; cell++) {
      const free = this.#past.filter(({ covered }) => !covered[cell]);
      if (free.length < ENOUGH) continue;
      const step = Math.max(1, free.length / LOOKS);
      const some: Uint8Array[] = [];
      // The newest ones count, and older ones between them.
      for (let i = free.length - 1; i >= 0 && some.length < LOOKS; i -= step) {
        some.push((free[Math.round(i)] as Look).flat);
      }
      const n = some.length;
      const top = Math.floor(cell / columns) * CELL;
      const left = (cell % columns) * CELL;
      for (let y = top; y < top + CELL; y++) {
        for (let i = y * width + left; i < y * width + left + CELL; i++) {
          for (let k = 0; k < n; k++) {
            const value = (some[k] as Uint8Array)[i] as number;
            let j = k - 1;
            while (j >= 0 && (values[j] as number) > value) {
              values[j + 1] = values[j] as number;
              j -= 1;
            }
            values[j + 1] = value;
          }
          const usual = values[n >> 1] as number;
          middle[i] = usual;
          // Without the two ends, because noise also has a say.
          const calm = (values[n - 2] as number) - (values[1] as number) < CALM;
          state[i] = !calm ? 1 : usual < SURE ? 4 : usual < MAYBE ? 3 : 2;
        }
      }
    }
  }

  /** Strokes that are not there any more, although nobody stands in front of them. */
  #wipe(at: number): boolean {
    let went = false;
    for (const stroke of this.strokes) {
      if (stroke.gone !== null) continue;
      let [seen, lost] = [0, 0];
      this.#each(stroke, (i) => {
        const state = this.#state[i] as number;
        if (state < 2) return;
        seen += 1;
        if (state === 2) lost += 1;
      });
      if (seen < SPECK / 2 || lost < seen * 0.65) continue;
      stroke.gone = at;
      went = true;
      this.#each(stroke, (i) => {
        this.#owner[i] = 0;
      });
    }
    return went;
  }

  #each({ id, left, top, width, height }: Stroke, visit: (i: number) => void) {
    for (let y = top; y < top + height; y++) {
      for (let i = y * this.width + left; i < y * this.width + left + width; i++) {
        if (this.#owner[i] === id) visit(i);
      }
    }
  }

  /** New ink, joined to strokes. */
  #write(picture: Picture): boolean {
    const { width, height } = this;
    const [state, owner] = [this.#state, this.#owner];
    const before = this.strokes.length;
    const edge = Math.round(width * 0.008);
    const stack: number[] = [];
    for (let start = 0; start < state.length; start++) {
      if (state[start] !== 4 || owner[start]) continue;
      const pixels: number[] = [];
      let [left, right, top, bottom, touches, sure] = [width, 0, height, 0, 0, 1];
      state[start] = 5;
      stack.push(start);
      while (stack.length) {
        const i = stack.pop() as number;
        pixels.push(i);
        const x = i % width;
        const y = (i - x) / width;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
          for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
            const j = v * width + u;
            if (owner[j]) touches += 1;
            const here = state[j] as number;
            if ((here === 4 || here === 3) && !owner[j]) {
              if (here === 4) sure += 1;
              state[j] = 5;
              stack.push(j);
            }
          }
        }
      }
      // Next to old ink, this is its rim, or a part that was hidden before. A rim is never dark.
      if (touches ? sure < PART : pixels.length < SPECK) continue;
      if (right < edge || left > width - edge || bottom < edge || top > height - edge) continue;
      this.#add(pixels, { left, top, width: right - left + 1, height: bottom - top + 1 }, picture);
    }
    return this.strokes.length > before;
  }

  #add(
    pixels: readonly number[],
    box: Pick<Stroke, 'left' | 'top' | 'width' | 'height'>,
    { data }: Picture,
  ) {
    const id = this.strokes.length + 1;
    const ink = new Uint8Array(box.width * box.height);
    const colour: Stroke['colour'] = [0, 0, 0];
    let weight = 0;
    for (const i of pixels) {
      this.#owner[i] = id;
      const x = i % this.width;
      const y = (i - x) / this.width;
      const strength = Math.min(1, (128 - (this.#middle[i] as number)) / 45);
      ink[(y - box.top) * box.width + x - box.left] = 255 * strength;
      // Only the middle of a line has the colour of the pen.
      const share = strength ** 3;
      weight += share;
      for (const c of [0, 1, 2] as const) colour[c] += share * (data[i * 4 + c] as number);
    }
    for (const c of [0, 1, 2] as const) colour[c] = Math.round(colour[c] / weight);
    this.strokes.push({ id, born: this.#bornAt(pixels), gone: null, ...box, ink, colour });
  }

  /** The first time it could be seen, or the time that somebody stood in front of it. */
  #bornAt(pixels: readonly number[]): number {
    const step = Math.max(1, Math.floor(pixels.length / 40));
    const some = pixels.filter((_, i) => i % step === 0);
    const cellOf = (i: number) => {
      const x = i % this.width;
      const y = (i - x) / this.width;
      const { columns, rows } = this.#cover;
      return (
        Math.min(rows - 1, Math.floor(y / CELL)) * columns +
        Math.min(columns - 1, Math.floor(x / CELL))
      );
    };
    const cells = some.map(cellOf);
    let seen = this.#past.at(-1)?.at ?? 0;
    for (let k = this.#past.length - 1; k >= 0; k--) {
      const { at, flat, covered } = this.#past[k] as Look;
      let [free, dark] = [0, 0];
      some.forEach((i, n) => {
        if (covered[cells[n] as number]) return;
        free += 1;
        if ((flat[i] as number) < MAYBE) dark += 1;
      });
      if (free < some.length / 2) continue;
      // Here the board was still empty. So it was written between this picture and the next one.
      if (dark < free / 2) return Math.max((at + seen) / 2, seen - LONG);
      seen = at;
    }
    const clear = Math.min(...cells.map((cell) => this.#clear[cell] as number));
    return clear > 0 ? Math.max((clear + seen) / 2, seen - LONG) : seen;
  }
}

/** Nobody hides what they write for longer than this before they step aside. */
const LONG = 15_000;
