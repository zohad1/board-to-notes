/** A picture in colour: red, green, blue and one unused byte for each pixel, as a canvas has it. */
export interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export const emptyPicture = (width: number, height: number): Picture => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4),
});

/** Brightness from 0 to 255. */
export function toGrey({ data }: Picture, grey: Uint8Array): Uint8Array {
  for (let i = 0, k = 0; i < grey.length; i++, k += 4) {
    grey[i] =
      ((data[k] as number) * 77 + (data[k + 1] as number) * 151 + (data[k + 2] as number) * 28) >>
      8;
  }
  return grey;
}

/**
 * How bright each pixel is next to its surroundings: 128 is the same, less is darker. Shadows and
 * lamps change slowly over a board, so they disappear, and thin lines stay.
 */
export class Flattener {
  readonly #width: number;
  readonly #height: number;
  readonly #reach: number;
  readonly #sums: Uint32Array;

  constructor(width: number, height: number, reach = Math.round(width / 32)) {
    this.#width = width;
    this.#height = height;
    this.#reach = reach;
    this.#sums = new Uint32Array((width + 1) * (height + 1));
  }

  flatten(grey: Uint8Array, flat: Uint8Array): Uint8Array {
    const [width, height, reach, sums] = [this.#width, this.#height, this.#reach, this.#sums];
    const line = width + 1;
    for (let y = 0; y < height; y++) {
      let row = 0;
      for (let x = 0; x < width; x++) {
        row += grey[y * width + x] as number;
        sums[(y + 1) * line + x + 1] = (sums[y * line + x + 1] as number) + row;
      }
    }
    for (let y = 0; y < height; y++) {
      const top = Math.max(0, y - reach);
      const bottom = Math.min(height, y + reach + 1);
      for (let x = 0; x < width; x++) {
        const left = Math.max(0, x - reach);
        const right = Math.min(width, x + reach + 1);
        const sum =
          (sums[bottom * line + right] as number) -
          (sums[top * line + right] as number) -
          (sums[bottom * line + left] as number) +
          (sums[top * line + left] as number);
        const mean = sum / ((bottom - top) * (right - left));
        const value = ((grey[y * width + x] as number) * 128) / Math.max(12, mean);
        flat[y * width + x] = Math.min(value, 255);
      }
    }
    return flat;
  }
}
