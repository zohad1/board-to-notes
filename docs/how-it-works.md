# How it works

Two pictures a second go through these steps.

1. **Straighten.** You put four corners on the board once. Everything outside is left out, and the board becomes a rectangle.
2. **Who is in front?** The board is cut into small squares. The program knows the colour of each square of the empty board. A square with another colour is behind somebody, and the squares next to it are not trusted either, because a sleeve looks like ink at its edge. If something looks different for 24 seconds without changing, it counts as the board from then on.
3. **Take the light away.** Shadows and lamps change slowly from place to place, and ink changes quickly. So each pixel is compared with its surroundings.
4. **What stays is ink.** A pixel is ink if it was dark in most of the last pictures in which nobody stood in front of it. Somebody who moves is never dark at the same place for long.
5. **When was it written?** Between the last picture in which the place was empty and the first one with ink. If the teacher hid it, it was written while they stood there, and at most 15 seconds before they stepped aside.
6. **What was wiped off?** Ink that is gone, although nobody stands there. A small part was a mistake, and disappears from the notes. A third of the board or more is the end of a page.
7. **If somebody touches the phone,** the known ink is searched up to 24 pixels around its old place, and the picture is moved back.

## How it was tested

There are no films of real lessons in this repository, because they would show real people. Instead a program makes lessons up: a board with uneven light, a camera with noise, and a teacher who walks, points, writes, corrects words and wipes the board. For these lessons it is known which pixel is ink, and since when.

Twelve lessons of 14 minutes, numbers 401 to 412, which were not used while the program was written. The board is wiped twice in each, and once somebody knocks against the phone. In 402 and 412 the second time is seconds before the end, so there is no third page:

| Lesson | Board | Found | Right | Late: half / nine of ten | Pages | Pages to the side |
| --- | --- | --- | --- | --- | --- | --- |
| 401 | white | 98.7% | 98.5% | -0.1 s / 0.2 s | 3 of 3 | 2 |
| 402 | black | 99.1% | 100.0% | -0.2 s / 0.2 s | 2 of 2 | 0 |
| 403 | black | 100.0% | 100.0% | -0.1 s / 0.2 s | 3 of 3 | 0 |
| 404 | white | 99.1% | 100.0% | -0.1 s / 0.2 s | 3 of 3 | 0 |
| 405 | black | 100.0% | 100.0% | -0.2 s / 0.2 s | 3 of 3 | 0 |
| 406 | white | 100.0% | 100.0% | -0.2 s / 0.2 s | 3 of 3 | 0 |
| 407 | white | 100.0% | 100.0% | -0.1 s / 0.2 s | 3 of 3 | 0 |
| 408 | white | 100.0% | 99.7% | -0.1 s / 0.2 s | 3 of 3 | 0 |
| 409 | black | 98.5% | 100.0% | -0.1 s / 0.2 s | 3 of 3 | 0 |
| 410 | white | 99.9% | 100.0% | -0.2 s / 0.2 s | 3 of 3 | 0 |
| 411 | black | 100.0% | 100.0% | 0.0 s / 3.4 s | 3 of 3 | 0 |
| 412 | white | 100.0% | 100.0% | -0.2 s / 0.2 s | 2 of 2 | 0 |

- **Found**: writing that is in the notes. Words that were corrected at once do not count.
- **Right**: ink in the notes that is really on the board.
- **Late**: the time between writing a letter and the time that the notes give for it. Below zero is a little too early, because two pictures a second are looked at.

If somebody touches the phone while the board is empty, there is no ink to compare with. Then a page can be a few pixels to the side. It is complete, but it does not lie exactly on the page before. That happened in lesson 401.

A picture took 33 to 50 ms on a laptop that worked on six lessons at once. Two pictures a second are needed.

## What it cannot do

- **It was never tested in a real classroom.** Real boards have old chalk dust, reflections of windows and worn-out pens. Expect it to be worse there than in the tables.
- The phone has to stand still. A light knock is corrected, but a phone in a hand does not work.
- What the teacher hides until it is wiped off was never seen, and is missing.
- Very thin or pale writing, and yellow pens on a white board, are too close to the colour of the board.
- Projectors and screens are not boards. Moving pictures on them become nonsense.
- It copies ink. It does not turn handwriting into text, so you cannot search in it.
- An hour of sound takes about 15 MB. If the storage of the browser is full, the notes are saved without the sound.
- Recording a class can need permission. The page says so, but it cannot check it.
