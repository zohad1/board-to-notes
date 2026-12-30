# Board to Notes

[![CI](https://github.com/zohad1/board-to-notes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/board-to-notes/actions/workflows/ci.yml)

**Try it: [board-to-notes.vercel.app](https://board-to-notes.vercel.app)**

**The whole board. Nobody in front of it.** Lean your phone against something in class. It copies what is written on the board, takes the teacher out of the picture, and keeps each line together with what was said while it was written. Tap a line, and hear it again.

![A lesson, with one line playing](docs/images/lesson.webp)

- **The teacher is gone.** What was hidden is filled in as soon as the board can be seen again.
- **Tap a line to hear it.** Each line knows when it was written.
- **Nothing gets lost.** When the board is wiped, a new page begins.
- **Every language, every formula.** The ink is copied as it is. No program guesses what it means.
- **No account, no upload.** Film and sound never leave the phone. The film is not even saved.

![Setting the corners of the board on a phone](docs/images/corners.webp)

## Try it without a class

**Try it with a made-up lesson** shows a teacher who does not exist, writing about the sky. The lesson is made up, but the notes are found in the same way as from a camera. You can also use a film that you already have.

## How well it works

Measured with twelve made-up lessons of 14 minutes that the program had never seen before. In each one the board is wiped twice, and somebody knocks against the phone once.

| | Worst lesson | Usual lesson |
| --- | --- | --- |
| Writing that was found | 98.5% | 100% |
| Ink in the notes that is really on the board | 98.5% | 100% |
| Pages that were found | all | all |

In eleven of the twelve lessons, nine of ten letters have a time in the notes that is at most 0.2 seconds late. In one it is 3.4 seconds. A picture takes less than 50 ms on a laptop, and two of them are looked at each second. **It was not tested in a real classroom yet.**

[How it works](docs/how-it-works.md) also says what it cannot do.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run dev      # the website, on port 5173
```

A phone only opens the camera on a secure address (`https`), so to film with a phone the website has to be deployed, or be reached through a secure tunnel.

| Command | What it does |
| --- | --- |
| `npm test` | Tests for finding ink, pages, lines and corners |
| `npm run test:e2e` | Goes the whole way in Chrome, with a pretend camera and microphone |
| `npm run measure -- 12 401 14 knock` | Films 12 made-up lessons of 14 minutes, from number 401, and touches the phone once in each |

## Deploy

A set of files, for example as one project on Vercel in the free plan. There are no settings and no keys.

## More

- [How it works, and what it cannot do](docs/how-it-works.md)
- [Architecture](docs/architecture.md) and [decisions](docs/adr)
- [Design notes](docs/design.md)

## License

[MIT](LICENSE)
