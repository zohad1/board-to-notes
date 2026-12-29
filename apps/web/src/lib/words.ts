/** 754000 is 12:34, and an hour later 1:12:34. */
export function clock(time: number): string {
  const all = Math.max(0, Math.round(time / 1000));
  const [hours, minutes, seconds] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60];
  const end = `${hours ? String(minutes).padStart(2, '0') : minutes}:${String(seconds).padStart(2, '0')}`;
  return hours ? `${hours}:${end}` : end;
}

export const day = (time: number) =>
  new Date(time).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

export const count = (number: number, one: string, more = `${one}s`) =>
  `${number} ${number === 1 ? one : more}`;
