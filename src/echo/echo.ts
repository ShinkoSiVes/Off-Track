// The echo math: no browser APIs, so it can be unit tested.

const SPEED_OF_SOUND = 343; // meters per second
const CHIRP_SECONDS = 0.003;
const CHIRP_START_HZ = 5000;
const CHIRP_END_HZ = 10000;

/** Long enough for most of the room's reverb to fade before the next chirp. */
export const PERIOD_SECONDS = 0.15;

const MIN_METERS = 0.5;
const MAX_METERS = 3.5;
/** Peaks closer together than this are treated as one surface. */
const MIN_PEAK_GAP_METERS = 0.15;
/** How far a peak must stand above the background to count. */
export const MIN_PEAK_TO_NOISE = 5;

export interface EchoPeak {
  meters: number;
  strength: number;
}

export interface EchoResult {
  /** False when the microphone did not pick up the chirp itself. */
  heardChirp: boolean;
  /** The most likely surface, or null when nothing was detected. */
  meters: number | null;
  /** 0 to 1. Low when another echo was almost as strong. */
  confidence: number;
  /** The strongest echoes, best first. */
  peaks: EchoPeak[];
}

/** A rising chirp with faded ends. A phase of 90 degrees gives its quarter-turn twin. */
export function makeChirp(sampleRate: number, phaseDegrees = 0): Float32Array<ArrayBuffer> {
  const length = Math.round(CHIRP_SECONDS * sampleRate);
  const chirp = new Float32Array(length);
  const sweep = (CHIRP_END_HZ - CHIRP_START_HZ) / CHIRP_SECONDS;
  const phase = (phaseDegrees * Math.PI) / 180;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const fade = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (length - 1));
    chirp[i] = fade * Math.sin(2 * Math.PI * (CHIRP_START_HZ * t + (sweep * t * t) / 2) + phase);
  }
  return chirp;
}

/** Averages the repeated chirps into one period. Steady echoes stay and random noise shrinks. */
function averagePeriods(recording: Float32Array, period: number): Float32Array {
  const repeats = Math.floor(recording.length / period);
  const average = new Float32Array(period);
  for (let i = 0; i < repeats * period; i++) average[i % period] += recording[i] / repeats;
  return average;
}

/** How strongly the chirp appears at each moment. The signal wraps around because the chirp loops. */
function matchChirp(signal: Float32Array, sampleRate: number): Float32Array {
  const chirp = makeChirp(sampleRate);
  const twin = makeChirp(sampleRate, 90);
  return signal.map((_, start) => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < chirp.length; i++) {
      const sample = signal[(start + i) % signal.length];
      a += sample * chirp[i];
      b += sample * twin[i];
    }
    return Math.hypot(a, b);
  });
}

/** The direct sound from the speaker. An echo can be louder, so prefer an earlier peak that is close in strength. */
function findDirectSound(match: Float32Array, sampleRate: number): number {
  const at = (i: number) => match[(i + match.length) % match.length];
  let loudest = 0;
  match.forEach((value, i) => {
    if (value > match[loudest]) loudest = i;
  });
  for (let back = Math.round(0.02 * sampleRate); back > 0; back--) {
    const i = loudest - back;
    if (at(i) > 0.5 * match[loudest] && at(i) >= at(i - 1) && at(i) >= at(i + 1)) {
      return (i + match.length) % match.length;
    }
  }
  return loudest;
}

export function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

/**
 * How to choose between echoes:
 * - loudest: the strongest one as recorded
 * - nearest: the first one at least half as strong as the loudest
 * - boosted: makes up for echoes fading with distance, which favors far surfaces
 */
export const scorings = ['loudest', 'nearest', 'boosted'] as const;
export type Scoring = (typeof scorings)[number];

/** The best separate echoes above the limit, best first. */
export function pickPeaks(
  strengthAt: (sample: number) => number,
  limit: number,
  first: number,
  last: number,
  toMeters: (samples: number) => number,
  scoring: Scoring = 'boosted',
  count = 3,
): EchoPeak[] {
  const candidates: EchoPeak[] = [];
  for (let i = first; i <= last; i++) {
    const isPeak = strengthAt(i) > strengthAt(i - 1) && strengthAt(i) >= strengthAt(i + 1);
    if (!isPeak || strengthAt(i) < limit) continue;
    candidates.push({ meters: toMeters(i), strength: strengthAt(i) * (scoring === 'boosted' ? toMeters(i) : 1) });
  }

  const peaks: EchoPeak[] = [];
  for (const candidate of candidates.sort((a, b) => b.strength - a.strength)) {
    const isNew = peaks.every((peak) => Math.abs(peak.meters - candidate.meters) > MIN_PEAK_GAP_METERS);
    if (isNew) peaks.push(candidate);
    if (peaks.length === count) break;
  }
  if (scoring === 'nearest' && peaks.length > 0) {
    const clear = peaks.filter((peak) => peak.strength >= peaks[0].strength / 2);
    const nearest = clear.reduce((a, b) => (a.meters < b.meters ? a : b));
    return [nearest, ...peaks.filter((peak) => peak !== nearest)];
  }
  return peaks;
}

/** Finds the distance to the nearest likely surface in a recording of the looping chirp. */
export function findEcho(recording: Float32Array, sampleRate: number): EchoResult {
  const nothing: EchoResult = { heardChirp: false, meters: null, confidence: 0, peaks: [] };
  const period = Math.round(PERIOD_SECONDS * sampleRate);
  if (recording.length < period) return nothing;

  const match = matchChirp(averagePeriods(recording, period), sampleRate);
  const direct = findDirectSound(match, sampleRate);
  const after = (samples: number) => match[(direct + samples) % period];
  const toMeters = (samples: number) => ((samples / sampleRate) * SPEED_OF_SOUND) / 2;
  const toSamples = (meters: number) => Math.round(((meters * 2) / SPEED_OF_SOUND) * sampleRate);

  // The quiet stretch between the last echo we look for and the next chirp.
  const quiet: number[] = [];
  for (let i = Math.round(0.04 * sampleRate); i < period - 0.01 * sampleRate; i++) quiet.push(after(i));
  const noise = median(quiet);
  if (after(0) === 0 || after(0) < noise * MIN_PEAK_TO_NOISE * 2) return nothing;

  const strengthAt = (i: number) => after(i) / after(0);
  const peaks = pickPeaks(strengthAt, (noise * MIN_PEAK_TO_NOISE) / after(0), toSamples(MIN_METERS), toSamples(MAX_METERS), toMeters);

  if (peaks.length === 0) return { ...nothing, heardChirp: true };
  const runnerUp = peaks[1]?.strength ?? 0;
  return { heardChirp: true, meters: peaks[0].meters, confidence: 1 - runnerUp / peaks[0].strength, peaks };
}
