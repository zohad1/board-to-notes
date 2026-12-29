import type { Corners, Picture, Stroke } from '@board/notes';
import type { Found, Order } from './find.worker.ts';

export interface Board {
  width: number;
  height: number;
  dark: boolean;
  /** The board in the picture, or null if the pictures already show nothing else. */
  corners: Corners | null;
}

/** Finds writing in one picture after the other. */
export class Finder {
  readonly strokes = new Map<number, Stroke>();
  /** Share of the board with something in front of it, from 0 to 1. */
  covered = 0;
  readonly #worker: Worker;
  #done: (() => void) | null = null;

  constructor(board: Board) {
    this.#worker = new Worker(new URL('./find.worker.ts', import.meta.url), { type: 'module' });
    this.#worker.onmessage = ({ data }: MessageEvent<Found>) => {
      for (const stroke of data.fresh) this.strokes.set(stroke.id, stroke);
      for (const { id, at } of data.gone) {
        const stroke = this.strokes.get(id);
        if (stroke) this.strokes.set(id, { ...stroke, gone: at });
      }
      this.covered = data.covered;
      this.#done?.();
      this.#done = null;
    };
    this.#send({ begin: board });
  }

  #send(order: Order, transfer: Transferable[] = []) {
    this.#worker.postMessage(order, { transfer });
  }

  get busy() {
    return this.#done !== null;
  }

  look(picture: ImageBitmap | Picture, at: number): Promise<void> {
    return new Promise((done) => {
      this.#done = done;
      if (picture instanceof ImageBitmap) this.#send({ image: picture, at }, [picture]);
      else this.#send({ picture, at }, [picture.data.buffer as ArrayBuffer]);
    });
  }

  stop() {
    this.#worker.terminate();
    this.#done?.();
  }
}
