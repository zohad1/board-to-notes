/** Records the lesson. Small pieces, so that nothing is lost if the phone gives up. */
export class Recorder {
  readonly #recorder: MediaRecorder;
  readonly #pieces: Blob[] = [];

  constructor(stream: MediaStream) {
    this.#recorder = new MediaRecorder(new MediaStream(stream.getAudioTracks()), {
      audioBitsPerSecond: 32_000,
    });
    this.#recorder.ondataavailable = ({ data }) => {
      if (data.size) this.#pieces.push(data);
    };
    this.#recorder.start(5000);
  }

  /** What was recorded until now. */
  get sound(): Blob {
    return new Blob(this.#pieces, { type: this.#recorder.mimeType });
  }

  stop(): Promise<Blob> {
    if (this.#recorder.state === 'inactive') return Promise.resolve(this.sound);
    return new Promise((done) => {
      this.#recorder.onstop = () => done(this.sound);
      this.#recorder.stop();
    });
  }
}
