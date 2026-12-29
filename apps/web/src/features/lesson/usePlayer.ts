import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lesson } from '../../lib/lessons.ts';
import { knowLength } from '../../lib/sources.ts';

export interface Player {
  /** Milliseconds, or null if nobody has pressed play yet. */
  now: number | null;
  playing: boolean;
  speed: number;
  toggle: () => void;
  goTo: (at: number) => void;
  setSpeed: (speed: number) => void;
}

/** Plays the recording. Without one, time still runs, and the device can read out what was said. */
export function usePlayer(lesson: Lesson, sound: Blob | null): Player {
  const [now, setNow] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const audio = useRef<HTMLAudioElement | null>(null);
  const place = useRef(0);

  useEffect(() => {
    if (!sound) return;
    const url = URL.createObjectURL(sound);
    const player = new Audio(url);
    player.onloadedmetadata = () => void knowLength(player);
    player.onended = () => setPlaying(false);
    audio.current = player;
    return () => {
      player.pause();
      audio.current = null;
      URL.revokeObjectURL(url);
    };
  }, [sound]);

  useEffect(() => {
    if (!playing) return;
    const player = audio.current;
    if (player) {
      player.currentTime = place.current / 1000;
      player.playbackRate = speed;
      player.play().catch(() => setPlaying(false));
    }
    let last = performance.now();
    const spoken = new Set((lesson.said ?? []).filter(({ at }) => at < place.current - 50));
    const timer = setInterval(() => {
      const time = performance.now();
      place.current = player ? player.currentTime * 1000 : place.current + (time - last) * speed;
      last = time;
      setNow(place.current);
      for (const line of lesson.said ?? []) {
        if (line.at > place.current || spoken.has(line)) continue;
        spoken.add(line);
        const voice = new SpeechSynthesisUtterance(line.text);
        voice.lang = 'en';
        voice.rate = speed;
        speechSynthesis.speak(voice);
      }
      if (!player && place.current >= lesson.length) setPlaying(false);
    }, 100);
    return () => {
      clearInterval(timer);
      player?.pause();
      if (lesson.said) speechSynthesis.cancel();
    };
  }, [playing, speed, lesson]);

  const goTo = useCallback((at: number) => {
    place.current = at;
    setNow(at);
    if (audio.current) audio.current.currentTime = at / 1000;
    // Starts again from the new place, also when it was playing.
    setPlaying(false);
    setTimeout(() => setPlaying(true));
  }, []);
  const toggle = () => {
    if (!playing && place.current >= lesson.length - 200) place.current = 0;
    setNow(place.current);
    setPlaying(!playing);
  };
  return { now, playing, speed, toggle, goTo, setSpeed };
}
