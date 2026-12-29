import { type Corners, InkFinder, type Picture, Straightener, type Stroke } from '@board/notes';

/** Looks for writing. It takes too long for the page itself. */
export type Order =
  | { begin: { width: number; height: number; dark: boolean; corners: Corners | null } }
  | { image: ImageBitmap; at: number }
  | { picture: Picture; at: number };

export interface Found {
  /** Strokes that are new, and the numbers of those that were wiped off, with the time. */
  fresh: Stroke[];
  gone: { id: number; at: number }[];
  /** Share of the board with something in front of it. */
  covered: number;
}

let finder: InkFinder | null = null;
let straightener: Straightener | null = null;
let straight: Picture | undefined;
let pen: OffscreenCanvasRenderingContext2D | null = null;
let sent = 0;
const wiped = new Set<number>();

function read(image: ImageBitmap): Picture {
  const { width, height } = image;
  if (pen?.canvas.width !== width || pen.canvas.height !== height) {
    pen = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  }
  if (!pen) throw new Error('This browser cannot read pictures.');
  pen.drawImage(image, 0, 0);
  image.close();
  return pen.getImageData(0, 0, width, height);
}

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if ('begin' in data) {
    const { width, height, dark, corners } = data.begin;
    finder = new InkFinder(width, height, dark);
    straightener = corners && new Straightener(corners, width, height);
    return;
  }
  if (!finder) return;
  let picture = 'image' in data ? read(data.image) : data.picture;
  if (straightener) {
    straight = straightener.straighten(picture, straight);
    picture = straight;
  }
  finder.look(picture, data.at);
  const fresh = finder.strokes.slice(sent);
  sent = finder.strokes.length;
  const gone: Found['gone'] = [];
  for (const stroke of finder.strokes) {
    if (stroke.gone === null || wiped.has(stroke.id)) continue;
    wiped.add(stroke.id);
    gone.push({ id: stroke.id, at: stroke.gone });
  }
  const { covered } = finder.cover;
  const share = covered.reduce((all, one) => all + one, 0) / covered.length;
  postMessage({ fresh, gone, covered: share } satisfies Found);
});
