import type { Picture } from '@board/notes';
import type { Board } from './finder.ts';
import type { Said } from './lessons.ts';

/** Where the pictures of a lesson come from. Milliseconds between two that are looked at. */
export const EVERY = 500;

export class SourceError extends Error {}

function explain(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') {
    return 'The camera or the microphone is blocked. Allow both for this page in the settings of your browser, then try again.';
  }
  if (name === 'NotFoundError') return 'This device has no camera, or no microphone.';
  if (name === 'NotReadableError') {
    return 'Another app is using the camera. Close it and try again.';
  }
  return 'The camera did not start.';
}

export interface Source {
  kind: 'camera' | 'file' | 'sample';
  title: string;
  made: number;
  view: HTMLVideoElement | HTMLCanvasElement;
  /** Milliseconds, or null while nobody knows when it ends. */
  length: number | null;
  /** Where the board is, if that is known. Otherwise somebody has to say it. */
  board?: Board;
  /** The picture at this time. */
  see: (at: number) => Promise<ImageBitmap | Picture>;
  /** Comes with a film. The camera has a stream to record. */
  sound: Blob | null;
  stream: MediaStream | null;
  said?: Said[];
  close: () => void;
}

function newVideo(): HTMLVideoElement {
  const view = document.createElement('video');
  view.muted = true;
  view.playsInline = true;
  return view;
}

export async function openCamera(): Promise<Source> {
  if (!navigator.mediaDevices) throw new SourceError('This page needs https to use the camera.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      // A teacher is far away, and these filters are made for a mouth next to the phone.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 15 },
      },
    });
    const view = newVideo();
    view.srcObject = stream;
    await view.play();
    const close = () => {
      for (const track of stream.getTracks()) track.stop();
    };
    return {
      kind: 'camera',
      title: 'New lesson',
      made: Date.now(),
      view,
      length: null,
      see: () => createImageBitmap(view),
      sound: null,
      stream,
      close,
    };
  } catch (error) {
    throw new SourceError(explain(error));
  }
}

export async function openFile(file: File): Promise<Source> {
  const view = newVideo();
  const url = URL.createObjectURL(file);
  view.preload = 'auto';
  view.src = url;
  const ready = await new Promise<boolean>((done) => {
    view.onloadeddata = () => done(true);
    view.onerror = () => done(false);
  });
  if (!ready || !view.videoWidth) {
    URL.revokeObjectURL(url);
    throw new SourceError(`This browser cannot open "${file.name}". Try an MP4 file.`);
  }
  return {
    kind: 'file',
    title: file.name.replace(/\.\w+$/, ''),
    made: file.lastModified,
    view,
    length: await knowLength(view),
    see: async (at) => {
      await seek(view, at / 1000);
      return createImageBitmap(view);
    },
    sound: file,
    stream: null,
    close: () => URL.revokeObjectURL(url),
  };
}

/** Recordings of a browser do not say how long they are, until somebody goes to their end. */
export async function knowLength(media: HTMLMediaElement): Promise<number> {
  if (media.duration === Number.POSITIVE_INFINITY) {
    await new Promise<void>((done) => {
      const check = () => {
        if (media.duration === Number.POSITIVE_INFINITY) return;
        media.removeEventListener('durationchange', check);
        done();
      };
      media.addEventListener('durationchange', check);
      media.currentTime = 1e9;
    });
    await seek(media, 0);
  }
  return media.duration * 1000;
}

export function seek(media: HTMLMediaElement, seconds: number): Promise<void> {
  return new Promise((done) => {
    media.addEventListener('seeked', () => done(), { once: true });
    media.currentTime = seconds;
  });
}
