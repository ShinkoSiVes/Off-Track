import { makeChirp, PERIOD_SECONDS } from './echo';
import type { Listening } from './filters';

const REPEATS = 12;
/** Time for the sound to reach the speaker before we start listening. */
const WARM_UP_SECONDS = 0.5;
const BACKGROUND_SECONDS = 0.3;

// Passes the raw microphone samples from the audio thread to the page.
const RECORDER_CODE = `
registerProcessor('recorder', class extends AudioWorkletProcessor {
  process([input]) {
    if (input[0]) this.port.postMessage(input[0].slice());
    return true;
  }
});`;

export interface EchoSensor {
  sampleRate: number;
  /** What the phone really applied, which can differ from what we asked for. */
  settings: MediaTrackSettings;
  /** Records the background, then the chirps at a volume from 0 to 1. */
  listen(volume: number): Promise<Listening>;
  close(): void;
}

/** Asks for the microphone. Call it from a tap, or the phone may block the sound. */
export async function openEchoSensor(): Promise<EchoSensor> {
  const context = new AudioContext();
  let stream: MediaStream | undefined;
  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    void context.close();
  };

  try {
    // Phone calls need these filters, but they would remove the echo.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    await context.resume();

    const recorderUrl = URL.createObjectURL(new Blob([RECORDER_CODE], { type: 'text/javascript' }));
    await context.audioWorklet.addModule(recorderUrl);
    URL.revokeObjectURL(recorderUrl);
  } catch (error) {
    close();
    throw error;
  }

  const { sampleRate } = context;
  const recorder = new AudioWorkletNode(context, 'recorder');
  context.createMediaStreamSource(stream).connect(recorder);
  recorder.connect(context.destination); // Silent, but it keeps the recorder running.

  const loop = context.createBuffer(1, Math.round(PERIOD_SECONDS * sampleRate), sampleRate);
  loop.copyToChannel(makeChirp(sampleRate), 0);

  function record(seconds: number): Promise<Float32Array> {
    const recording = new Float32Array(Math.round(seconds * sampleRate));
    let filled = 0;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        recorder.port.onmessage = null;
        reject(new Error('The microphone stopped sending sound.'));
      }, seconds * 1000 + 3000);
      recorder.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        const part = data.subarray(0, recording.length - filled);
        recording.set(part, filled);
        filled += part.length;
        if (filled < recording.length) return;
        recorder.port.onmessage = null;
        clearTimeout(timeout);
        resolve(recording);
      };
    });
  }

  async function listen(volume: number): Promise<Listening> {
    const background = await record(BACKGROUND_SECONDS);
    const gain = new GainNode(context, { gain: volume });
    const speaker = new AudioBufferSourceNode(context, { buffer: loop, loop: true });
    speaker.connect(gain).connect(context.destination);
    speaker.start();
    try {
      await new Promise((resolve) => setTimeout(resolve, WARM_UP_SECONDS * 1000));
      return { background, recording: await record(REPEATS * PERIOD_SECONDS), sampleRate };
    } finally {
      speaker.stop();
      gain.disconnect();
    }
  }

  return { sampleRate, settings: stream.getAudioTracks()[0].getSettings(), listen, close };
}
