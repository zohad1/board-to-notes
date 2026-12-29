import type { Stroke } from '@board/notes';
import { type DBSchema, openDB } from 'idb';

/** Something that was said, for lessons without a recording. */
export interface Said {
  /** Milliseconds. */
  at: number;
  text: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** When it was filmed. */
  made: number;
  /** Milliseconds. */
  length: number;
  width: number;
  height: number;
  dark: boolean;
  strokes: Stroke[];
  sound: 'recording' | 'device-voice' | 'none';
  said?: Said[];
  /** Not finished: the page was closed while filming. */
  cut?: boolean;
}

interface Store extends DBSchema {
  lessons: { key: string; value: Lesson };
  /** Apart from the lessons, because it is large and only needed for listening. */
  sounds: { key: string; value: Blob };
}

let database: ReturnType<typeof open> | null = null;
const open = () =>
  openDB<Store>('board-to-notes', 1, {
    upgrade(db) {
      db.createObjectStore('lessons', { keyPath: 'id' });
      db.createObjectStore('sounds');
    },
  });
const db = () => {
  database ??= open();
  return database;
};

export const listLessons = async () =>
  (await (await db()).getAll('lessons')).sort((a, b) => b.made - a.made);
export const getLesson = async (id: string) => (await db()).get('lessons', id);
export const getSound = async (id: string) => (await db()).get('sounds', id);

export async function saveLesson(lesson: Lesson, sound?: Blob | null) {
  const transaction = (await db()).transaction(['lessons', 'sounds'], 'readwrite');
  if (sound) await transaction.objectStore('sounds').put(sound, lesson.id);
  await transaction.objectStore('lessons').put(lesson);
  await transaction.done;
}

export async function removeLesson(id: string) {
  const transaction = (await db()).transaction(['lessons', 'sounds'], 'readwrite');
  await transaction.objectStore('lessons').delete(id);
  await transaction.objectStore('sounds').delete(id);
  await transaction.done;
}
