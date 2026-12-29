import type { Picture } from '@board/notes';
import type { Begin } from './sample.worker.ts';
import type { Source } from './sources.ts';

/** What the teacher says to each line. The device reads it out. */
const SAID = [
  'Look out of the window. Why is the sky blue? Air has no colour.',
  'Sunlight looks white, but all colours are in it. A rainbow shows them.',
  'The air throws short waves in all directions. Long waves go straight on.',
  'Blue waves are short. Red waves are longer.',
  'Seven hundred by four hundred and fifty, multiplied by itself four times. That is about six.',
  'So six times more blue than red reaches your eye from the side. That is why the sky is blue.',
  'In the evening the light goes a long way through the air. The blue is gone, and the sky is red.',
];

const answerOf = <T>(worker: Worker) =>
  new Promise<T>((done, fail) => {
    worker.onmessage = ({ data }: MessageEvent<T>) => done(data);
    worker.onerror = () => fail(new Error('The sample did not start.'));
  });

/** A lesson for people who are not in a classroom now. */
export async function openSample(): Promise<Source> {
  const worker = new Worker(new URL('./sample.worker.ts', import.meta.url), { type: 'module' });
  const { width, height, dark, starts, length } = await answerOf<Begin>(worker);
  const view = document.createElement('canvas');
  view.width = width;
  view.height = height;
  const pen = view.getContext('2d');
  return {
    kind: 'sample',
    title: 'Why is the sky blue?',
    made: Date.now(),
    view,
    length,
    board: { width, height, dark, corners: null },
    async see(at) {
      const answer = answerOf<Picture>(worker);
      worker.postMessage(at);
      const picture = await answer;
      pen?.putImageData(
        new ImageData(picture.data as Uint8ClampedArray<ArrayBuffer>, width, height),
        0,
        0,
      );
      return picture;
    },
    sound: null,
    stream: null,
    said: SAID.map((text, i) => ({ at: starts[i] ?? 0, text })),
    close: () => worker.terminate(),
  };
}
