# Architecture

```
packages/board   everything that has to be right, without a browser: straightening the board,
                 finding ink, pages, lines, and lessons that never took place for tests
apps/web         the pages, the camera, the sound, the storage, and two workers
lab              films made-up lessons and compares what was found with what was written
```

There is no server. The website is a set of files.

```mermaid
flowchart LR
    S[Camera, film or made-up lesson] -->|2 pictures a second| W
    subgraph W [Worker]
        A[Straightener] --> B[CoverFinder] --> C[InkFinder]
    end
    W -->|strokes that came or went| P[Page on the screen]
    M[Microphone] --> R[Recorder]
    P --> D[(IndexedDB)]
    R --> D
    D --> L[Lesson: pages, lines, sound]
```

## Parts worth knowing

- **`Source`** ([sources.ts](../apps/web/src/lib/sources.ts)) is anything that shows a board: the camera, a film from the phone, or the made-up lesson. All three go the same way after that.
- **`CoverFinder`** ([cover.ts](../packages/board/src/cover.ts)) knows how each square of the empty board looks, and so which squares are behind somebody.
- **`InkFinder`** ([ink.ts](../packages/board/src/ink.ts)) turns pictures into strokes. A stroke has a shape, a colour, the time it was written, and the time it was wiped off.
- **`pagesOf` and `linesOf`** ([pages.ts](../packages/board/src/pages.ts)) only look at finished strokes. So a page can be made again from a saved lesson.
- **The worker** ([find.worker.ts](../apps/web/src/lib/find.worker.ts)) sends only what changed, and gets the next picture when it is done with the last one. A slow phone sees fewer pictures, and does not fall behind.
- **Saving**: while filming, the lesson is saved every 20 seconds. If the browser is closed, only the last seconds are gone.
