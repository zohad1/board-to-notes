import { emptyPicture, type Picture } from './picture.ts';

export interface Point {
  x: number;
  y: number;
}
/** The board in the picture of the camera: top left, top right, bottom right, bottom left. */
export type Corners = readonly [Point, Point, Point, Point];

/** Eight numbers that say where a point of the flat board is in the picture of the camera. */
export function viewOf(corners: Corners, width: number, height: number): number[] {
  const from = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ] as const;
  const rows = corners.flatMap(({ x: u, y: v }, i) => {
    const [x, y] = from[i] as readonly [number, number];
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ];
  });
  for (let i = 0; i < 8; i++) {
    let best = i;
    for (let j = i + 1; j < 8; j++) {
      if (Math.abs(rows[j]?.[i] as number) > Math.abs(rows[best]?.[i] as number)) best = j;
    }
    const row = rows[best] as number[];
    rows[best] = rows[i] as number[];
    rows[i] = row;
    const lead = row[i] as number;
    if (Math.abs(lead) < 1e-12) throw new Error('These corners do not make a board.');
    for (let k = i; k < 9; k++) row[k] = (row[k] as number) / lead;
    for (let j = 0; j < 8; j++) {
      const other = rows[j] as number[];
      const part = other[i] as number;
      if (j === i || part === 0) continue;
      for (let k = i; k < 9; k++) other[k] = (other[k] as number) - part * (row[k] as number);
    }
  }
  return rows.map((row) => row[8] as number);
}

/** The board as if the camera was right in front of it. */
export class Straightener {
  readonly width: number;
  readonly height: number;
  readonly #places: Float32Array;

  constructor(corners: Corners, width: number, height: number) {
    this.width = width;
    this.height = height;
    const [a, b, c, d, e, f, g, h] = viewOf(corners, width, height) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    this.#places = new Float32Array(width * height * 2);
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 2) {
        const w = g * (x + 0.5) + h * (y + 0.5) + 1;
        this.#places[i] = (a * (x + 0.5) + b * (y + 0.5) + c) / w - 0.5;
        this.#places[i + 1] = (d * (x + 0.5) + e * (y + 0.5) + f) / w - 0.5;
      }
    }
  }

  straighten(
    { width, height, data }: Picture,
    into = emptyPicture(this.width, this.height),
  ): Picture {
    const places = this.#places;
    const out = into.data;
    for (let i = 0, k = 0; i < places.length; i += 2, k += 4) {
      const x = Math.min(width - 1.001, Math.max(0, places[i] as number));
      const y = Math.min(height - 1.001, Math.max(0, places[i + 1] as number));
      const [left, top] = [x | 0, y | 0];
      const [s, t] = [x - left, y - top];
      const at = (top * width + left) * 4;
      const below = at + width * 4;
      for (let c = 0; c < 3; c++) {
        out[k + c] =
          ((data[at + c] as number) * (1 - s) + (data[at + 4 + c] as number) * s) * (1 - t) +
          ((data[below + c] as number) * (1 - s) + (data[below + 4 + c] as number) * s) * t;
      }
      out[k + 3] = 255;
    }
    return into;
  }
}

/** Width over height of the board, from how long its edges look. */
export function shapeOf([a, b, c, d]: Corners): number {
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  return (far(a, b) + far(d, c)) / Math.max(1, far(a, d) + far(b, c));
}
