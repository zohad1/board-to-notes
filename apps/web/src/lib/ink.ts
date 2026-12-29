import type { Stroke } from '@board/notes';

type Colour = Stroke['colour'];

/** The colour of a pen on paper that fits to the chalk or marker. White chalk becomes dark ink. */
export function onPaper([r, g, b]: Colour, dark: boolean): Colour {
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const strength = (most - least) / Math.max(1, most);
  if (strength < (dark ? 0.2 : 0.3)) return [32, 38, 58];
  // The same colour, but strong and dark enough to read on white.
  const scale = 150 / Math.max(1, most - least);
  return [r, g, b].map((one) => Math.round((one - least) * scale + 12)) as Colour;
}

/** Strokes as small pictures, so that they are only made once. */
const made = new WeakMap<Stroke, OffscreenCanvas>();

function pictureOf(stroke: Stroke, dark: boolean): OffscreenCanvas {
  const known = made.get(stroke);
  if (known) return known;
  const { width, height, ink } = stroke;
  const canvas = new OffscreenCanvas(width, height);
  const image = new ImageData(width, height);
  const colour = onPaper(stroke.colour, dark);
  for (let i = 0; i < ink.length; i++) {
    image.data.set(colour, i * 4);
    image.data[i * 4 + 3] = ink[i] as number;
  }
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  made.set(stroke, canvas);
  return canvas;
}

/** Draws strokes. Those that were written after `now` are only a shadow. */
export function draw(
  canvas: HTMLCanvasElement,
  strokes: Iterable<Stroke>,
  { width, height, dark }: { width: number; height: number; dark: boolean },
  now = Number.POSITIVE_INFINITY,
) {
  const scale = 2;
  if (canvas.width !== width * scale || canvas.height !== height * scale) {
    canvas.width = width * scale;
    canvas.height = height * scale;
  }
  const pen = canvas.getContext('2d');
  if (!pen) return;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = 'high';
  for (const stroke of strokes) {
    pen.globalAlpha = stroke.born <= now ? 1 : 0.16;
    pen.drawImage(
      pictureOf(stroke, dark),
      stroke.left * scale,
      stroke.top * scale,
      stroke.width * scale,
      stroke.height * scale,
    );
  }
  pen.globalAlpha = 1;
}
