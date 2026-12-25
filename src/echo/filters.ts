// Noise filtering and auto-correction for the echo. No browser APIs, so it can be unit tested.
import { makeChirp, median, MIN_PEAK_TO_NOISE, PERIOD_SECONDS, pickPeaks, type EchoPeak, type Scoring } from './echo';

export interface Listening {
  background: Float32Array;
  recording: Float32Array;
  sampleRate: number;
}

/** Each filter can be switched off to check that it helps. */
export const allFilters = {
  bandPass: true,
  range: true,
  median: true,
  ringing: true,
  background: true,
  outliers: true,
  temperature: true,
  calibration: true,
};
export type Filters = typeof allFilters;

/** What follows the direct sound, as a fraction of it. Two parts keep the timing within each wave. */
export interface Profile {
  re: number[];
  im: number[];
}

export interface Correction {
  temperature: number; // Celsius
  offset: number; // meters, measured at a known 1 m
  ringing: Profile | null;
}

export interface FilteredResult {
  /** The corrected distance, or null when nothing was detected. */
  meters: number | null;
  /** The same reading before the calibration offset. */
  uncalibrated: number | null;
  peaks: EchoPeak[];
}

const PROFILE_SECONDS = 0.06;
/** Slightly past 3 m, or a wall at 3 m could never read a few centimeters long. */
const RANGE = { min: 0.5, max: 3.2 };
const FULL_RANGE = { min: 0.5, max: 3.5 };
const GROUPS = 4;
export const PEAKS_SHOWN = 5;
const AGREE_METERS = 0.1;
/** Anything fainter than this fraction of the direct sound is ignored, even in perfect silence. */
const FAINTEST = 0.002;

export const isClipping = ({ recording }: Listening) => recording.some((sample) => Math.abs(sample) > 0.98);

export const speedOfSound = (celsius: number) => 343 + 0.6 * (celsius - 20);

/** Keeps 5 to 10 kHz, the range of the chirp. */
export function bandPass(signal: Float32Array, sampleRate: number): Float32Array {
  const half = 48;
  const lowPass = (hz: number, i: number) =>
    i === 0 ? (2 * hz) / sampleRate : Math.sin((2 * Math.PI * hz * i) / sampleRate) / (Math.PI * i);
  const taps = Array.from({ length: 2 * half + 1 }, (_, n) => {
    const i = n - half;
    return (lowPass(10000, i) - lowPass(5000, i)) * (0.5 + 0.5 * Math.cos((Math.PI * i) / (half + 1)));
  });
  return signal.map((_, at) => {
    let sum = 0;
    for (let n = 0; n < taps.length; n++) sum += taps[n] * (signal[at + n - half] ?? 0);
    return sum;
  });
}

function matchChirp(signal: Float32Array, sampleRate: number) {
  const chirp = makeChirp(sampleRate);
  const twin = makeChirp(sampleRate, 90);
  const length = Math.max(0, signal.length - chirp.length);
  const re = new Float32Array(length);
  const im = new Float32Array(length);
  for (let start = 0; start < length; start++) {
    for (let i = 0; i < chirp.length; i++) {
      re[start] += signal[start + i] * chirp[i];
      im[start] += signal[start + i] * twin[i];
    }
  }
  return { re, im, size: re.map((value, i) => Math.hypot(value, im[i])) };
}

/** One profile per chirp, each lined up with its own direct sound, so dropped audio only spoils one of them. */
export function getProfiles({ background, recording, sampleRate }: Listening, useBandPass: boolean) {
  const clean = (signal: Float32Array) => (useBandPass ? bandPass(signal, sampleRate) : signal);
  const { re, im, size } = matchChirp(clean(recording), sampleRate);
  const noise = median([...matchChirp(clean(background), sampleRate).size]);
  const period = Math.round(PERIOD_SECONDS * sampleRate);
  const length = Math.round(PROFILE_SECONDS * sampleRate);

  function findDirect(from: number, to: number): number {
    let loudest = Math.max(1, from);
    for (let i = loudest; i < Math.min(to, size.length); i++) if (size[i] > size[loudest]) loudest = i;
    // An echo can be louder than the direct sound, so prefer an earlier peak that is close in strength.
    for (let i = Math.max(1, from, loudest - Math.round(0.02 * sampleRate)); i < loudest; i++) {
      if (size[i] > 0.5 * size[loudest] && size[i] >= size[i - 1] && size[i] >= size[i + 1]) return i;
    }
    return loudest;
  }

  const profiles: Profile[] = [];
  const directs: number[] = [];
  const slack = Math.round(0.03 * sampleRate);
  for (let direct = findDirect(0, period); direct + length < size.length; ) {
    const power = size[direct] ** 2;
    if (size[direct] > noise * MIN_PEAK_TO_NOISE * 2) {
      const profile: Profile = { re: [], im: [] };
      for (let i = direct; i < direct + length; i++) {
        profile.re.push((re[i] * re[direct] + im[i] * im[direct]) / power);
        profile.im.push((im[i] * re[direct] - re[i] * im[direct]) / power);
      }
      profiles.push(profile);
      directs.push(size[direct]);
    }
    direct = findDirect(direct + period - slack, direct + period + slack);
  }
  return { profiles, noise: directs.length ? noise / median(directs) : 0 };
}
export type Profiles = ReturnType<typeof getProfiles>;

/** Combines profiles point by point. The median ignores a sudden noise, and the average does not. */
export function combine(profiles: Profile[], useMedian = true): Profile {
  const merge = (values: number[]) =>
    useMedian ? median(values) : values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    re: profiles[0].re.map((_, i) => merge(profiles.map((profile) => profile.re[i]))),
    im: profiles[0].im.map((_, i) => merge(profiles.map((profile) => profile.im[i]))),
  };
}

export function findFilteredEcho(
  { profiles, noise }: Profiles,
  sampleRate: number,
  filters: Filters,
  correction: Correction,
  scoring: Scoring = 'loudest',
): FilteredResult {
  const nothing: FilteredResult = { meters: null, uncalibrated: null, peaks: [] };
  if (profiles.length < GROUPS) return nothing;

  const speed = filters.temperature ? speedOfSound(correction.temperature) : 343;
  const { min, max } = filters.range ? RANGE : FULL_RANGE;
  const toMeters = (samples: number) => ((samples / sampleRate) * speed) / 2;
  const toSamples = (meters: number) => Math.round(((meters * 2) / speed) * sampleRate);
  const ringing = filters.ringing ? correction.ringing : null;

  function findPeaks(chosen: Profile[]): EchoPeak[] {
    const { re, im } = combine(chosen, filters.median);
    const sizes = re.map((value, i) => Math.hypot(value - (ringing?.re[i] ?? 0), im[i] - (ringing?.im[i] ?? 0)));
    const lateReverb = median(sizes.slice(Math.round(0.04 * sampleRate)));
    const limit = Math.max(lateReverb, filters.background ? noise / Math.sqrt(chosen.length) : 0);
    const threshold = Math.max(limit * MIN_PEAK_TO_NOISE, FAINTEST);
    return pickPeaks((i) => sizes[i], threshold, toSamples(min), toSamples(max), toMeters, scoring, PEAKS_SHOWN);
  }

  const peaks = findPeaks(profiles);
  let uncalibrated: number | null = peaks[0]?.meters ?? null;
  if (filters.outliers) {
    const groups = Array.from({ length: GROUPS }, (_, g) => profiles.filter((_, i) => i % GROUPS === g));
    const readings = groups.flatMap((group) => findPeaks(group)[0]?.meters ?? []);
    const middle = readings.length ? median(readings) : 0;
    const agreeing = readings.filter((reading) => Math.abs(reading - middle) <= AGREE_METERS);
    uncalibrated = agreeing.length >= GROUPS - 1 ? median(agreeing) : null;
  }
  if (uncalibrated === null) return { ...nothing, peaks };
  return { uncalibrated, meters: uncalibrated - (filters.calibration ? correction.offset : 0), peaks };
}
