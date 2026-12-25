import type { EchoResult } from './echo';
import { openEchoSensor, type EchoSensor } from './measure';

const DISTANCES = [1, 2, 3];
const TRIES = 10;
const PASSES_NEEDED = 8;
const ALLOWED_ERROR = 0.2;

const startButton = document.querySelector<HTMLButtonElement>('#start')!;
const statusText = document.querySelector<HTMLParagraphElement>('#status')!;
const details = document.querySelector<HTMLPreElement>('#details')!;

let step = -1; // -1 means the instructions have not been read yet.
let passedDistances = 0;
let busy = false;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const metersText = (meters: number) => (meters === 1 ? '1 meter' : `${meters} meters`);

/** Shows and speaks a message, and waits until the speech is over so it is not recorded. */
async function say(message: string): Promise<void> {
  statusText.textContent = message;
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(message);
  await Promise.race([
    new Promise<void>((resolve) => {
      speech.onend = () => resolve();
      speech.onerror = () => resolve();
      speechSynthesis.speak(speech);
    }),
    // Some phones never report the end of the speech.
    pause(3000 + message.length * 100),
  ]);
  speechSynthesis.cancel();
  await pause(400);
}

function log(line: string): void {
  details.textContent += `${line}\n`;
}

function logTry(number: number, result: EchoResult): void {
  if (!result.heardChirp) return log(`${number}. chirp not heard`);
  const peaks = result.peaks.map(({ meters, strength }) => `${meters.toFixed(2)} m (${strength.toFixed(3)})`);
  log(`${number}. ${peaks.join(', ') || 'nothing detected'}`);
}

const placeText = (distance: number) =>
  `Hold the phone up, facing the wall, ${metersText(distance)} away. Then tap and stay still.`;

/** Returns a spoken summary, or null when the phone never heard its own chirps. */
async function testDistance(sensor: EchoSensor, distance: number): Promise<string | null> {
  log(`\n${metersText(distance)}: strongest echoes, best first`);
  const results: EchoResult[] = [];
  for (let i = 1; i <= TRIES; i++) {
    const result = await sensor.measure();
    logTry(i, result);
    results.push(result);
    await pause(200);
  }

  if (results.every((result) => !result.heardChirp)) return null;

  const passes = results.filter(
    ({ meters }) => meters !== null && Math.abs(meters - distance) <= ALLOWED_ERROR,
  ).length;
  const passed = passes >= PASSES_NEEDED;
  if (passed) passedDistances++;
  log(`${passes} of ${TRIES} within 20 cm: ${passed ? 'passed' : 'failed'}`);

  return `At ${metersText(distance)}, ${passes} of ${TRIES} tries were within 20 centimeters. ${passed ? 'Passed.' : 'Failed.'}`;
}

function errorText(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return 'The microphone is blocked. Allow it in the browser settings, then tap to try again.';
  }
  return `The echo test could not run. ${error instanceof Error ? error.message : ''} Tap to try again.`;
}

async function runStep(): Promise<void> {
  if (step === -1) {
    step = 0;
    passedDistances = 0;
    details.textContent = '';
    await say(
      'Echo test. You need a bare wall, a tape measure and a quiet room. ' +
        `Turn the volume up and disconnect any headphones. ${placeText(DISTANCES[0])}`,
    );
    return;
  }

  // Without this, the screen can turn off partway through.
  const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
  let sensor: EchoSensor | undefined;
  try {
    statusText.textContent = 'Measuring. Stay still.';
    sensor = await openEchoSensor();
    if (step === 0) {
      const { echoCancellation, noiseSuppression, autoGainControl } = sensor.settings;
      log(`Sample rate ${sensor.sampleRate} Hz`);
      log(`Echo cancellation ${echoCancellation}, noise suppression ${noiseSuppression}, auto gain ${autoGainControl}`);
    }
    const summary = await testDistance(sensor, DISTANCES[step]);
    sensor.close();
    if (summary === null) {
      await say('I could not hear the chirps. Turn up the volume, disconnect any headphones, then tap to try again.');
      return;
    }
    step++;
    if (step < DISTANCES.length) {
      await say(`${summary} Next: ${placeText(DISTANCES[step])}`);
    } else {
      step = -1;
      const verdict = passedDistances === DISTANCES.length ? 'passed' : 'failed';
      await say(`${summary} The echo test is finished, and it ${verdict}. Tap to start again.`);
    }
  } catch (error) {
    sensor?.close();
    await say(errorText(error));
  } finally {
    await wakeLock?.release();
  }
}

startButton.addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  await runStep();
  busy = false;
});
