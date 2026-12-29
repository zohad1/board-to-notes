import { type ChangeEvent, useEffect, useState } from 'react';
import { type Lesson, listLessons } from '../../lib/lessons.ts';
import { clock, day } from '../../lib/words.ts';
import styles from './Home.module.css';

export default function Home({ onVideo }: { onVideo: (file: File) => void }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  useEffect(() => {
    listLessons().then(setLessons, () => setLessons([]));
  }, []);
  const choose = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    if (file) onVideo(file);
  };
  return (
    <main className={styles.home}>
      <section className={styles.cover}>
        <div className={styles.label}>
          <p className={styles.name}>Board to Notes</p>
          <h1>The whole board. Nobody in front of it.</h1>
          <p className={styles.text}>
            Put your phone in front of the class. It copies what is written, takes the teacher out
            of the picture, and keeps each line together with what was said to it.
          </p>
        </div>
        <div className={styles.ways}>
          <a href="#/film" className="button">
            Film a lesson
          </a>
          <label className="button quiet">
            Use a film you have
            <input type="file" accept="video/*" className="hidden" onChange={choose} />
          </label>
          <a href="#/sample" className="button quiet">
            Try it with a made-up lesson
          </a>
        </div>
      </section>
      {lessons && lessons.length > 0 && (
        <section className={styles.shelf}>
          <h2>Your lessons</h2>
          <ul>
            {lessons.map(({ id, title, made, length }) => (
              <li key={id}>
                <a href={`#/lesson/${id}`} className={styles.book}>
                  <strong>{title}</strong>
                  <span>
                    {day(made)}, {clock(length)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className={styles.private}>
        No account, and nothing is uploaded. Lessons stay in this browser, on this device.
      </p>
    </main>
  );
}
