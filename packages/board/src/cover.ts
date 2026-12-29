/** Side of the squares that are either free or behind somebody, in pixels. */
export const CELL = 16;

/** A square counts as free if its colour is so close to the one that the board has there. */
const NEAR = 0.17;
/** A square that looks different, but does not change for so long, is what the board looks like now. */
const SETTLED = 24_000;

interface Seen {
  /** Red, green and blue of the board itself, without the writing on it. */
  colour: [number, number, number];
}

/** What a square looks like now, when that is not the board, and since when. */
interface Other {
  colour: Seen['colour'];
  since: number;
}

/** Knows how each square of the empty board looks, and so where somebody stands in front of it. */
export class CoverFinder {
  readonly columns: number;
  readonly rows: number;
  /** 1 for each square with something in front of it. */
  readonly covered: Uint8Array;
  readonly #board: (Seen | null)[];
  readonly #other: Other[];
  readonly #width: number;
  readonly #dark: boolean;

  constructor(width: number, height: number, dark: boolean) {
    this.#width = width;
    this.#dark = dark;
    this.columns = Math.floor(width / CELL);
    this.rows = Math.floor(height / CELL);
    this.covered = new Uint8Array(this.columns * this.rows);
    this.#board = Array(this.covered.length).fill(null);
    this.#other = Array.from(this.covered, () => ({ colour: [-1, -1, -1], since: 0 }));
  }

  /** The usual colour of the brighter pixels, or of the darker ones on a dark board. */
  #colourOf(data: Uint8ClampedArray, column: number, row: number): Seen['colour'] {
    const lights: number[] = [];
    const places: number[] = [];
    for (let y = 1; y < CELL; y += 3) {
      for (let x = 1; x < CELL; x += 3) {
        const k = ((row * CELL + y) * this.#width + column * CELL + x) * 4;
        places.push(k);
        lights.push((data[k] as number) + 2 * (data[k + 1] as number) + (data[k + 2] as number));
      }
    }
    // Writing is thin, so more than half of a square is always the board itself.
    const order = lights
      .map((_, i) => i)
      .sort((a, b) => (lights[a] as number) - (lights[b] as number));
    const from = Math.floor(order.length * (this.#dark ? 0.15 : 0.5));
    const some = order.slice(from, from + Math.ceil(order.length * 0.35));
    const colour: Seen['colour'] = [0, 0, 0];
    for (const i of some) {
      for (const c of [0, 1, 2] as const) {
        colour[c] += (data[(places[i] as number) + c] as number) / some.length;
      }
    }
    return colour;
  }

  look(data: Uint8ClampedArray, at: number): Uint8Array {
    for (let row = 0, i = 0; row < this.rows; row++) {
      for (let column = 0; column < this.columns; column++, i++) {
        const colour = this.#colourOf(data, column, row);
        const board = this.#board[i];
        const free = Boolean(board && differ(colour, board.colour) < NEAR);
        this.covered[i] = free ? 0 : 1;
        if (free && board) {
          // Daylight changes slowly.
          for (const c of [0, 1, 2] as const)
            board.colour[c] += (colour[c] - board.colour[c]) * 0.02;
        }
        const other = this.#other[i] as Other;
        if (free || differ(colour, other.colour) > NEAR / 2) {
          other.colour = colour;
          other.since = at;
        } else if (at - other.since > (board ? SETTLED : SETTLED / 4)) {
          this.#board[i] = { colour };
        }
      }
    }
    return this.covered;
  }
}

/** Difference of two colours. A soft shadow changes all three parts alike, and counts only half. */
function differ(a: Seen['colour'], b: Seen['colour']): number {
  const parts = a.map((one, c) => (one + 8) / ((b[c] as number) + 8));
  const mean = parts.reduce((all, one) => all + one, 0) / 3;
  const tint = Math.max(...parts.map((one) => Math.abs(one / mean - 1)));
  return Math.max(Math.abs(mean - 1) / 2, tint);
}
