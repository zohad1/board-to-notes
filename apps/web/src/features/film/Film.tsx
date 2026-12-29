import type { Corners as Board } from '@board/notes';
import { useEffect, useRef, useState } from 'react';
import { draw } from '../../lib/ink.ts';
import { clock } from '../../lib/words.ts';
import { Corners } from './Corners.tsx';
import styles from './Film.module.css';
import { boardOf, type State, useFilm, type What } from './useFilm.ts';

/** Most of the picture, until somebody moves the corners. */
function firstCorners({ videoWidth: w, videoHeight: h }: HTMLVideoElement): Board {
  return [
    { x: w * 0.06, y: h * 0.08 },
    { x: w * 0.94, y: h * 0.08 },
    { x: w * 0.94, y: h * 0.92 },
    { x: w * 0.06, y: h * 0.92 },
  ];
}

/** A black or green board, or a white one? Looks at the middle of it. */
function looksDark(view: HTMLVideoElement): boolean {
  const pen = new OffscreenCanvas(32, 18).getContext('2d');
  if (!pen) return false;
  pen.drawImage(view, 0, 0, 32, 18);
  const { data } = pen.getImageData(6, 4, 20, 10);
  let sum = 0;
  for (let i = 1; i < data.length; i += 4) sum += data[i] as number;
  return sum / (data.length / 4) < 120;
}

interface SetupProps {
  view: HTMLVideoElement;
  live: boolean;
  onStart: (corners: Board, dark: boolean) => void;
}

function Setup({ view, live, onStart }: SetupProps) {
  const [corners, setCorners] = useState(() => firstCorners(view));
  const [dark, setDark] = useState(() => looksDark(view));
  return (
    <section className={styles.setup}>
      <div>
        <h1>Put the four corners on the board.</h1>
        <p>
          {live && 'Lean the phone against something, so that nobody has to hold it. '}
          Everything outside of the corners is left out.
        </p>
      </div>
      <Corners view={view} corners={corners} onChange={setCorners} />
      <fieldset className={styles.kind}>
        <legend>The board is</legend>
        <label>
          <input type="radio" name="kind" checked={dark} onChange={() => setDark(true)} />
          black or green
        </label>
        <label>
          <input type="radio" name="kind" checked={!dark} onChange={() => setDark(false)} />
          white
        </label>
      </fieldset>
      <div className={styles.go}>
        <button type="button" className="button" onClick={() => onStart(corners, dark)}>
          {live ? 'Start' : 'Make the notes'}
        </button>
        <a href="#/" className="button quiet">
          Back
        </a>
      </div>
      {live && (
        <p className={styles.fair}>
          Sound is recorded, too. Ask your teacher first. Nothing leaves this phone.
        </p>
      )}
    </section>
  );
}

const TITLES = {
  camera: 'Writing with you.',
  file: 'Reading the film.',
  sample: 'A made-up lesson.',
};

type Running = Extract<State, { step: 'running' }>;

function Live({ state, time, onStop }: { state: Running; time: number; onStop: () => void }) {
  const { source, board, finder } = state;
  const page = useRef<HTMLCanvasElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    place.current?.append(source.view);
    return () => source.view.remove();
  }, [source]);
  useEffect(() => {
    if (!page.current) return;
    const now = [...finder.strokes.values()].filter(({ gone }) => gone === null);
    draw(page.current, now, board);
    // Somebody close to the phone also hides the board, but not for long.
    setCovered((before) => (finder.covered > 0.75 ? before + 1 : 0));
  }, [time, finder, board]);
  const live = source.kind === 'camera';
  const lost = live && covered > 40;
  return (
    <section className={styles.live}>
      <header>
        <h1>{TITLES[source.kind]}</h1>
        <p className={styles.time}>
          <span className={live ? styles.dot : ''} />
          {clock(time)}
          {source.length !== null && ` of ${clock(source.length)}`}
        </p>
      </header>
      {lost && (
        <p role="alert" className={styles.lost}>
          The board looks different. Did the phone move? Stop, and start a new lesson.
        </p>
      )}
      <div className={`sheet ${styles.page}`}>
        <canvas
          ref={page}
          role="img"
          aria-label="What is on the board now"
          style={{ aspectRatio: `${board.width} / ${board.height}` }}
        />
        {time > 8000 && finder.strokes.size === 0 && (
          <p className={styles.wait}>
            Nothing yet. Writing appears some seconds after the teacher steps aside.
          </p>
        )}
      </div>
      <footer>
        <div ref={place} className={styles.small} />
        <button type="button" className="button" onClick={onStop}>
          {live ? 'End of the lesson' : 'Stop here'}
        </button>
      </footer>
    </section>
  );
}

export default function Film({ what }: { what: What }) {
  const { state, time, start, finish } = useFilm(what);
  return (
    <main className={styles.film}>
      {state.step === 'opening' && (
        <p role="status">{what === 'camera' ? 'Opening the camera.' : 'Opening the film.'}</p>
      )}
      {state.step === 'saving' && <p role="status">Saving the notes.</p>}
      {state.step === 'failed' && (
        <section className={styles.setup}>
          <h1>That did not work.</h1>
          <p role="alert">{state.message}</p>
          <a href="#/" className="button">
            Back
          </a>
        </section>
      )}
      {state.step === 'corners' && state.source.view instanceof HTMLVideoElement && (
        <Setup
          view={state.source.view}
          live={state.source.kind === 'camera'}
          onStart={(corners, dark) => void start(state.source, boardOf(corners, dark))}
        />
      )}
      {state.step === 'running' && <Live state={state} time={time} onStop={finish} />}
    </main>
  );
}
