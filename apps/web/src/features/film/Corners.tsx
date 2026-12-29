import type { Corners as Board, Point } from '@board/notes';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react';
import styles from './Film.module.css';

const NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'] as const;
const KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Props {
  view: HTMLVideoElement;
  corners: Board;
  onChange: (corners: Board) => void;
}

/** The picture of the camera, with four handles to put on the corners of the board. */
export function Corners({ view, corners, onChange }: Props) {
  const place = useRef<HTMLDivElement>(null);
  const [width, height] = [view.videoWidth, view.videoHeight];
  useEffect(() => {
    place.current?.append(view);
    return () => view.remove();
  }, [view]);

  const move = (which: number, { x, y }: Point) => {
    const point = { x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)) };
    onChange(corners.map((one, i) => (i === which ? point : one)) as unknown as Board);
  };
  const drag = (which: number) => (event: PointerEvent) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = place.current?.getBoundingClientRect();
    if (!box) return;
    move(which, {
      x: ((event.clientX - box.left) / box.width) * width,
      y: ((event.clientY - box.top) / box.height) * height,
    });
  };
  const press = (which: number) => (event: KeyboardEvent) => {
    const way = KEYS[event.key];
    const point = corners[which];
    if (!way || !point) return;
    event.preventDefault();
    const step = (event.shiftKey ? 0.05 : 0.01) * width;
    move(which, { x: point.x + way[0] * step, y: point.y + way[1] * step });
  };

  return (
    <div className={styles.picture} style={{ aspectRatio: `${width} / ${height}` }}>
      <div ref={place} className={styles.view} />
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <path
          className={styles.outside}
          d={`M0 0H${width}V${height}H0Z M${corners.map(({ x, y }) => `${x} ${y}`).join('L')}Z`}
        />
        <polygon points={corners.map(({ x, y }) => `${x},${y}`).join(' ')} />
      </svg>
      {corners.map(({ x, y }, i) => (
        <button
          key={NAMES[i]}
          type="button"
          className={styles.handle}
          style={{ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%` }}
          aria-label={`${NAMES[i]} corner. Move it with the arrow keys.`}
          onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={drag(i)}
          onKeyDown={press(i)}
        />
      ))}
    </div>
  );
}
