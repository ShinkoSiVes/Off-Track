import { findEcho, median, scorings, type Scoring } from './echo';
import {
  allFilters, combine, findFilteredEcho, getProfiles, isClipping, PEAKS_SHOWN,
  type Correction, type FilteredResult, type Filters, type Listening, type Profile, type Profiles,
} from './filters';
import { openEchoSensor, type EchoSensor } from './measure';

const DISTANCES = [1, 2, 3];
const TRIES = 10;
const PASSES_NEEDED = 8;
const ALLOWED_ERROR = 0.2;

const statusText = document.querySelector<HTMLParagraphElement>('#status')!;
const details = document.querySelector<HTMLPreElement>('#details')!;
const setup = document.querySelector<HTMLSelectElement>('#setup')!;
const temperature = document.querySelector<HTMLInputElement>('#temperature')!;
const scoringMenu = document.querySelector<HTMLSelectElement>('#scoring')!;
const switches = document.querySelector<HTMLFieldSetElement>('#filters')!;

const filterNames: Record<keyof Filters | 'autoVolume', string> = {
  bandPass: '5 to 10 kHz only',
  range: '0.5 to 3 m only',
  median: 'Median of the chirps',
  ringing: "Remove the phone's ringing",
  background: 'Limit from background noise',
  outliers: 'Drop readings that disagree',
  temperature: 'Room temperature',
  calibration: '1 meter calibration',
  autoVolume: 'Automatic volume',
};
const filterKeys = Object.keys(allFilters) as (keyof Filters)[];
for (const [key, name] of Object.entries(filterNames)) {
  const label = document.createElement('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', id: `filter-${key}`, checked: true });
  label.append(box, ` ${name}`);
  switches.append(label);
}
const isOn = (key: string) => document.querySelector<HTMLInputElement>(`#filter-${key}`)!.checked;
const chosenScoring = () => scoringMenu.value as Scoring;
const chosenFilters = () => Object.fromEntries(filterKeys.map((key) => [key, isOn(key)])) as Filters;

// Saved on this phone only.
const SAVED = 'off-track-echo';
interface Saved {
  offset: number;
  ringing: { profile: Profile; sampleRate: number } | null;
}
let saved: Saved = { offset: 0, ringing: null };
try {
  saved = { ...saved, ...JSON.parse(localStorage.getItem(SAVED) ?? '{}') };
} catch {
  // Damaged data counts as not calibrated.
}
function save(changes: Partial<Saved>): void {
  saved = { ...saved, ...changes };
  localStorage.setItem(SAVED, JSON.stringify(saved));
}
const getCorrection = (sampleRate: number): Correction => ({
  temperature: Number.isNaN(temperature.valueAsNumber) ? 20 : temperature.valueAsNumber,
  offset: saved.offset,
  ringing: saved.ringing?.sampleRate === sampleRate ? saved.ringing.profile : null,
});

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

let volume = 0.7;
let loudestAllowed = 1;

/** Listens up to 3 times, quieter if the recording clips and louder if no echo stands out. */
async function listenAtGoodVolume(sensor: EchoSensor): Promise<{ heard: Listening; result: FilteredResult; profiles: Profiles }> {
  for (let attempt = 1; ; attempt++) {
    const heard = await sensor.listen(volume);
    const filters = chosenFilters();
    const profiles = getProfiles(heard, filters.bandPass);
    const result = findFilteredEcho(profiles, sensor.sampleRate, filters, getCorrection(sensor.sampleRate), chosenScoring());
    const clipping = isClipping(heard);
    const tooWeak = result.peaks.length === 0 && volume < loudestAllowed;
    if (!isOn('autoVolume') || attempt === 3 || (!clipping && !tooWeak)) {
      if (clipping) log('Clipping: the recording is too loud');
      return { heard, result, profiles };
    }
    if (clipping) loudestAllowed = volume = volume / 2;
    else volume = Math.min(loudestAllowed, volume * 2);
    log(`Volume changed to ${volume.toFixed(2)}`);
  }
}

const showMeters = (meters: number | null) => (meters === null ? 'nothing' : meters.toFixed(2));

const placeText = (distance: number) =>
  `Hold the phone up, facing the wall, ${metersText(distance)} away. Then tap and stay still.`;

/** Returns a spoken summary, or null when the phone never heard its own chirps. */
async function testDistance(sensor: EchoSensor, distance: number): Promise<string | null> {
  log(`\n${metersText(distance)}: raw > corrected (loudest echoes, % of the direct sound)`);
  const filters = chosenFilters();
  const correction = getCorrection(sensor.sampleRate);
  const isClose = (meters: number | null) => meters !== null && Math.abs(meters - distance) <= ALLOWED_ERROR;
  const score = { raw: 0, corrected: 0 };
  const scoreWithout = new Map(filterKeys.filter((key) => filters[key]).map((key) => [key, 0]));
  const scoreByScoring = new Map(scorings.map((scoring) => [scoring, 0]));
  const scoring = chosenScoring();
  let wallSeen = 0;
  let heardChirps = false;

  for (let i = 1; i <= TRIES; i++) {
    const { heard, result, profiles } = await listenAtGoodVolume(sensor);
    const raw = findEcho(heard.recording, sensor.sampleRate);
    heardChirps ||= raw.heardChirp;
    const { peaks: loudest } = findFilteredEcho(profiles, sensor.sampleRate, filters, correction, 'loudest');
    const peaks = loudest.map(({ meters, strength }) => `${meters.toFixed(2)} (${(strength * 100).toFixed(1)})`);
    if (loudest.some(({ meters }) => isClose(meters))) wallSeen++;
    log(`${i}. ${showMeters(raw.meters)} > ${showMeters(result.meters)} (${peaks.join(', ')})`);
    if (isClose(raw.meters)) score.raw++;
    if (isClose(result.meters)) score.corrected++;

    // The same recording again with one thing changed, so the comparison is fair.
    for (const [option, count] of scoreByScoring) {
      const { meters } = findFilteredEcho(profiles, sensor.sampleRate, filters, correction, option);
      if (isClose(meters)) scoreByScoring.set(option, count + 1);
    }
    for (const [key, count] of scoreWithout) {
      const input = key === 'bandPass' ? getProfiles(heard, false) : profiles;
      const without = findFilteredEcho(input, sensor.sampleRate, { ...filters, [key]: false }, correction, scoring);
      if (isClose(without.meters)) scoreWithout.set(key, count + 1);
    }
    await pause(100);
  }

  if (!heardChirps) return null;

  log(`Within 20 cm: raw ${score.raw}, corrected ${score.corrected} of ${TRIES}`);
  log(`Wall among the ${PEAKS_SHOWN} loudest echoes: ${wallSeen} of ${TRIES}`);
  for (const [option, count] of scoreByScoring) log(`  picking the ${option}: ${count}`);
  for (const [key, count] of scoreWithout) log(`  without "${filterNames[key]}": ${count}`);
  const passes = score.corrected;
  const passed = passes >= PASSES_NEEDED;
  if (passed) passedDistances++;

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
    await say(
      'Echo test. You need a bare wall, a tape measure and a quiet room. ' +
        `Turn the volume up and disconnect any headphones. ${placeText(DISTANCES[0])}`,
    );
    return;
  }

  await withSensor(async (sensor) => {
    if (step === 0) {
      const { echoCancellation, noiseSuppression, autoGainControl } = sensor.settings;
      const ringing = getCorrection(sensor.sampleRate).ringing ? 'saved' : 'not saved';
      log(`\n=== ${setup.value}, ${temperature.value} C, ${new Date().toLocaleTimeString()}`);
      log(`Picking the ${chosenScoring()} echo`);
      log(`${sensor.sampleRate} Hz. Browser filters: ${echoCancellation}, ${noiseSuppression}, ${autoGainControl}`);
      log(`Calibration ${(saved.offset * 100).toFixed(1)} cm, ringing ${ringing}`);
    }
    const summary = await testDistance(sensor, DISTANCES[step]);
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
  });
}

/** Opens the microphone, keeps the screen on, and speaks any error. */
async function withSensor(work: (sensor: EchoSensor) => Promise<void>): Promise<void> {
  const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
  let sensor: EchoSensor | undefined;
  try {
    statusText.textContent = 'Measuring. Stay still.';
    sensor = await openEchoSensor();
    await work(sensor);
  } catch (error) {
    await say(errorText(error));
  } finally {
    sensor?.close();
    await wakeLock?.release();
  }
}

/** Measures a wall at a known 1 m and saves the difference. It refuses a doubtful reading. */
const calibrate = () =>
  withSensor(async (sensor) => {
    const readings: number[] = [];
    for (let i = 0; i < 5; i++) readings.push((await listenAtGoodVolume(sensor)).result.uncalibrated ?? NaN);
    const shown = readings.map((meters) => (Number.isNaN(meters) ? 'nothing' : meters.toFixed(3)));
    log(`\nCalibration at 1 m, ${setup.value}, ${chosenScoring()}: ${shown.join(', ')}`);
    const offset = median(readings) - 1;
    const steady = readings.every((meters) => Math.abs(meters - 1 - offset) < 0.05);
    if (!steady || Math.abs(offset) > 0.3) {
      return say('Not saved. The readings were not a steady 1 meter, so they may be from something else.');
    }
    save({ offset });
    await say(`Calibration saved. The difference was ${Math.round(offset * 100)} centimeters.`);
  });

const recordRinging = () =>
  withSensor(async (sensor) => {
    const profiles: Profile[] = [];
    for (let i = 0; i < 5; i++) profiles.push(...getProfiles(await sensor.listen(volume), isOn('bandPass')).profiles);
    if (profiles.length === 0) return say('Not saved. I could not hear the chirps.');
    save({ ringing: { profile: combine(profiles), sampleRate: sensor.sampleRate } });
    await say('The ringing is saved.');
  });

async function reset(): Promise<void> {
  save({ offset: 0, ringing: null });
  log('\nCalibration and ringing reset');
  await say('The calibration and ringing are reset.');
}

function onTap(selector: string, action: () => Promise<void>): void {
  document.querySelector(selector)!.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    await action();
    busy = false;
  });
}
onTap('#start', runStep);
onTap('#calibrate', calibrate);
onTap('#ringing', recordRinging);
onTap('#reset', reset);
