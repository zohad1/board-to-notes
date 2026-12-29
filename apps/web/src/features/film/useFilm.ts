import { type Corners, shapeOf } from '@board/notes';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Board, Finder } from '../../lib/finder.ts';
import { type Lesson, saveLesson } from '../../lib/lessons.ts';
import { openSample } from '../../lib/sample.ts';
import { Recorder } from '../../lib/sound.ts';
import { EVERY, openCamera, openFile, type Source, SourceError } from '../../lib/sources.ts';

export type State =
  | { step: 'opening' }
  | { step: 'failed'; message: string }
  | { step: 'corners'; source: Source }
  | { step: 'running'; source: Source; board: Board; finder: Finder }
  | { step: 'saving' };

/** Pictures are made this wide. More does not help, because a line of chalk is thick. */
const WIDTH = 960;
/** The lesson is saved so often while it is filmed. */
const SAFE = 20_000;

export function boardOf(corners: Corners, dark: boolean): Board {
  const height = Math.min(960, Math.max(320, WIDTH / shapeOf(corners)));
  return { width: WIDTH, height: Math.round(height / 16) * 16, dark, corners };
}

/** Keeps the screen on. A phone that sleeps does not film. */
function stayAwake() {
  let lock: WakeLockSentinel | null = null;
  const ask = () => {
    if (document.visibilityState !== 'visible') return;
    navigator.wakeLock?.request('screen').then(
      (got) => {
        lock = got;
      },
      () => undefined,
    );
  };
  ask();
  document.addEventListener('visibilitychange', ask);
  return () => {
    document.removeEventListener('visibilitychange', ask);
    void lock?.release();
  };
}

/** What to make notes of: the camera, a made-up lesson, or a film. */
export type What = 'camera' | 'sample' | File;

const openThis = (what: What): Promise<Source> => {
  if (what === 'camera') return openCamera();
  return what === 'sample' ? openSample() : openFile(what);
};

export function useFilm(what: What) {
  const [state, setState] = useState<State>({ step: 'opening' });
  /** Milliseconds of the lesson that are done. */
  const [time, setTime] = useState(0);
  const stop = useRef<(() => void) | null>(null);

  const start = useCallback(async (source: Source, board: Board) => {
    const finder = new Finder(board);
    const lesson: Lesson = {
      id: crypto.randomUUID(),
      title: source.title,
      made: source.made,
      length: 0,
      width: board.width,
      height: board.height,
      dark: board.dark,
      strokes: [],
      sound: source.said ? 'device-voice' : 'recording',
      said: source.said,
    };
    let running = true;
    let recorder: Recorder | null = null;
    const sleep = stayAwake();
    stop.current = () => {
      running = false;
    };
    setState({ step: 'running', source, board, finder });
    const now = (at: number): Lesson => ({
      ...lesson,
      length: at,
      strokes: [...finder.strokes.values()],
    });
    let at = 0;
    try {
      if (source.length !== null) {
        for (; running && at < source.length; at += EVERY) {
          await finder.look(await source.see(at), at);
          setTime(at);
        }
        at = Math.min(at, source.length);
      } else if (source.stream) {
        recorder = new Recorder(source.stream);
        const zero = performance.now();
        let saved = 0;
        while (running) {
          at = performance.now() - zero;
          await finder.look(await source.see(at), at);
          setTime(at);
          if (at - saved > SAFE) {
            saved = at;
            await saveLesson({ ...now(at), cut: true }, recorder.sound);
          }
          const rest = EVERY - (performance.now() - zero - at);
          await new Promise((done) => setTimeout(done, Math.max(0, rest)));
        }
      }
      setState({ step: 'saving' });
      const sound = recorder ? await recorder.stop() : source.sound;
      const whole = now(at);
      // A film can be too large for the storage. Then the notes are still worth keeping.
      await saveLesson(whole, sound).catch(() => saveLesson({ ...whole, sound: 'none' }));
      location.replace(`#/lesson/${lesson.id}`);
    } catch {
      setState({ step: 'failed', message: 'The lesson could not be saved. Is the storage full?' });
    } finally {
      finder.stop();
      sleep();
      source.close();
    }
  }, []);

  useEffect(() => {
    let open: Source | null = null;
    let gone = false;
    openThis(what).then(
      (source) => {
        if (gone) return source.close();
        open = source;
        if (source.board) void start(source, source.board);
        else setState({ step: 'corners', source });
      },
      (error) => {
        if (gone) return;
        const message = error instanceof SourceError ? error.message : 'Something went wrong.';
        setState({ step: 'failed', message });
      },
    );
    return () => {
      gone = true;
      stop.current?.();
      open?.close();
    };
  }, [what, start]);

  return { state, time, start, finish: () => stop.current?.() };
}
