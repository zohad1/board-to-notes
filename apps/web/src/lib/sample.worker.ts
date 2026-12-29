import { LessonCamera, lessonOf } from '@board/notes/simulate';

/** Draws a classroom that does not exist. The writing is found in it like in a real one. */
const TEXT = [
  'WHY IS THE SKY BLUE?',
  'SUNLIGHT = ALL COLOURS',
  'AIR SCATTERS SHORT WAVES',
  'BLUE 450 NM   RED 700 NM',
  '(700 / 450) 4 TIMES = 6',
  'SO 6 X MORE BLUE THAN RED',
  'EVENING > LONG WAY > RED SKY',
];
const lesson = lessonOf(14, 6, TEXT);
const camera = new LessonCamera(lesson);

const { width, height, dark, starts, length } = lesson;
export interface Begin {
  width: number;
  height: number;
  dark: boolean;
  /** Milliseconds. */
  starts: number[];
  length: number;
}
postMessage({
  width,
  height,
  dark,
  starts: starts.map((at) => at * 1000),
  length: Math.floor(length * 1000),
} satisfies Begin);

addEventListener('message', ({ data }: MessageEvent<number>) => {
  const picture = camera.picture(data / 1000);
  postMessage(picture, { transfer: [picture.data.buffer as ArrayBuffer] });
});
