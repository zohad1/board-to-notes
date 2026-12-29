import { pagesOf } from '@board/notes';
import { useEffect, useMemo, useState } from 'react';
import { draw } from '../../lib/ink.ts';
import { getLesson, getSound, type Lesson, removeLesson, saveLesson } from '../../lib/lessons.ts';
import { clock, count, day } from '../../lib/words.ts';
import styles from './Lesson.module.css';
import { Sheet } from './Sheet.tsx';
import { usePlayer } from './usePlayer.ts';

/** People write while they speak, and the camera sees it a little later. */
const BEFORE = 4000;
const SPEEDS = [1, 1.5, 2];

function Notes({ lesson, sound }: { lesson: Lesson; sound: Blob | null }) {
  const [title, setTitle] = useState(lesson.title);
  const [sure, setSure] = useState(false);
  const pages = useMemo(() => pagesOf(lesson.strokes, lesson.length), [lesson]);
  const player = usePlayer(lesson, sound);

  const rename = (value: string) => {
    setTitle(value);
    void saveLesson({ ...lesson, title: value.trim() || 'New lesson' });
  };
  const share = async () => {
    const files = await Promise.all(
      pages.map(async ({ strokes }, i) => {
        const canvas = document.createElement('canvas');
        draw(canvas, strokes, lesson);
        const pen = canvas.getContext('2d');
        if (pen) {
          pen.globalCompositeOperation = 'destination-over';
          pen.fillStyle = '#fff';
          pen.fillRect(0, 0, canvas.width, canvas.height);
        }
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
        return new File([blob ?? ''], `${title} ${i + 1}.png`, { type: 'image/png' });
      }),
    );
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title }).catch(() => undefined);
      return;
    }
    for (const file of files) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    }
  };

  return (
    <main className={styles.lesson}>
      <a href="#/" className={styles.back}>
        All lessons
      </a>
      <header>
        <h1 className="hidden">{title}</h1>
        <label>
          <span className="hidden">Name of the lesson</span>
          <input
            className={styles.title}
            value={title}
            maxLength={80}
            onChange={({ target }) => rename(target.value)}
          />
        </label>
        <p>
          {day(lesson.made)}, {clock(lesson.length)}, {count(pages.length, 'page')}
        </p>
      </header>
      {lesson.cut && (
        <p className={styles.note}>
          This lesson was cut off. Everything until {clock(lesson.length)} is here.
        </p>
      )}
      {pages.length ? (
        <p className={styles.hint}>
          {lesson.sound === 'none'
            ? 'There is no sound with this lesson. Press play to see it being written.'
            : 'Tap a line to hear what was said while it was written.'}
        </p>
      ) : (
        <p className={styles.note}>
          No writing was found. Were the corners on the board, and was the right kind of board
          chosen?
        </p>
      )}
      {pages.map((page, i) => (
        <Sheet
          key={page.from}
          lesson={lesson}
          page={page}
          number={i + 1}
          now={player.now}
          onLine={({ born }) => player.goTo(Math.max(0, born - BEFORE))}
        />
      ))}
      <div className={styles.actions}>
        <button type="button" className="button quiet" onClick={share} disabled={!pages.length}>
          Share as pictures
        </button>
        <button
          type="button"
          className="button quiet"
          onClick={() => print()}
          disabled={!pages.length}
        >
          Print or save as PDF
        </button>
        {sure ? (
          <button
            type="button"
            className="button danger"
            onClick={() => void removeLesson(lesson.id).then(() => location.replace('#/'))}
          >
            Yes, delete it for good
          </button>
        ) : (
          <button type="button" className="button quiet" onClick={() => setSure(true)}>
            Delete
          </button>
        )}
      </div>
      <section className={styles.player} aria-label="Player">
        <button type="button" className={styles.play} onClick={player.toggle}>
          {player.playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          aria-label="Place in the lesson"
          aria-valuetext={`${clock(player.now ?? 0)} of ${clock(lesson.length)}`}
          min={0}
          max={lesson.length}
          step={1000}
          value={player.now ?? 0}
          onChange={({ target }) => player.goTo(Number(target.value))}
        />
        <span className={styles.clock}>{clock(player.now ?? 0)}</span>
        <button
          type="button"
          className={styles.speed}
          aria-label={`Speed ${player.speed}. Change it.`}
          onClick={() =>
            player.setSpeed(SPEEDS[(SPEEDS.indexOf(player.speed) + 1) % SPEEDS.length] as number)
          }
        >
          {player.speed}×
        </button>
      </section>
    </main>
  );
}

export default function LessonPage({ id }: { id: string }) {
  const [found, setFound] = useState<{ lesson: Lesson; sound: Blob | null } | 'none' | null>(null);
  useEffect(() => {
    Promise.all([getLesson(id), getSound(id)]).then(
      ([lesson, sound]) => setFound(lesson ? { lesson, sound: sound ?? null } : 'none'),
      () => setFound('none'),
    );
  }, [id]);
  if (!found) return null;
  if (found === 'none') {
    return (
      <main className={styles.lesson}>
        <h1>This lesson is not on this device.</h1>
        <a href="#/" className="button">
          All lessons
        </a>
      </main>
    );
  }
  return <Notes {...found} />;
}
