import { type Line, linesOf, type Page } from '@board/notes';
import { useEffect, useMemo, useRef } from 'react';
import { draw } from '../../lib/ink.ts';
import type { Lesson } from '../../lib/lessons.ts';
import { clock } from '../../lib/words.ts';
import styles from './Lesson.module.css';

interface Props {
  lesson: Lesson;
  page: Page;
  number: number;
  now: number | null;
  onLine: (line: Line) => void;
}

const part = (value: number, of: number) => `${(value / of) * 100}%`;

/** One page. Each line is a button that plays what was said to it. */
export function Sheet({ lesson, page, number, now, onLine }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = lesson;
  const lines = useMemo(() => linesOf(page.strokes, width), [page, width]);
  // Only a new stroke changes the picture, and not each tick of the clock.
  const written =
    now === null || now > page.to
      ? page.strokes.length
      : page.strokes.filter(({ born }) => born <= now).length;
  useEffect(() => {
    if (!canvas.current) return;
    const until = page.strokes[written - 1]?.born ?? Number.NEGATIVE_INFINITY;
    draw(canvas.current, page.strokes, lesson, until);
  }, [page, lesson, written]);
  const current = now === null ? undefined : lines.findLast(({ born }) => born <= now);
  const reading = now !== null && now >= page.from && now <= page.to;
  return (
    <section className={`sheet ${styles.sheet}`} aria-label={`Page ${number}`}>
      <p className={styles.number} aria-hidden="true">
        {number}
      </p>
      <div className={styles.board} style={{ aspectRatio: `${width} / ${height}` }}>
        <canvas ref={canvas} role="img" aria-label={`The board, page ${number}`} />
        {lines.map((line, i) => (
          <button
            key={line.strokes[0]?.id}
            type="button"
            className={styles.line}
            aria-current={reading && line === current ? 'true' : undefined}
            aria-label={`Line ${i + 1}, written at ${clock(line.born)}. Listen.`}
            title={`Listen from ${clock(line.born)}`}
            style={{
              left: part(line.left - 8, width),
              top: part(line.top - 3, height),
              width: part(line.width + 16, width),
              height: part(line.height + 6, height),
            }}
            onClick={() => onLine(line)}
          />
        ))}
      </div>
    </section>
  );
}
