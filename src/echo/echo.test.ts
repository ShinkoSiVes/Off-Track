import { describe, expect, it } from 'vitest';
import { findEcho, makeChirp, PERIOD_SECONDS } from './echo';

interface Sound {
  meters: number;
  volume: number;
}

/** Repeatable noise between -1 and 1. */
function noiseMaker(seed = 1): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
}

/** Twelve looping chirps, each followed by its echoes, starting partway through the loop. */
function record(sampleRate: number, echoes: Sound[], noise = 0.02, direct = 0.5): Float32Array {
  const period = Math.round(PERIOD_SECONDS * sampleRate);
  const chirp = makeChirp(sampleRate);
  const random = noiseMaker();
  const recording = new Float32Array(period * 12).map(() => noise * random());
  for (const { meters, volume } of [{ meters: 0, volume: direct }, ...echoes]) {
    const delay = Math.round(0.137 * sampleRate + ((meters * 2) / 343) * sampleRate);
    for (let repeat = -1; repeat < 12; repeat++) {
      chirp.forEach((value, i) => {
        const at = repeat * period + delay + i;
        if (at >= 0 && at < recording.length) recording[at] += value * volume;
      });
    }
  }
  return recording;
}

describe('findEcho', () => {
  for (const sampleRate of [44100, 48000]) {
    for (const meters of [0.6, 1, 2, 3]) {
      it(`finds a wall at ${meters} m at ${sampleRate} Hz`, () => {
        const result = findEcho(record(sampleRate, [{ meters, volume: 0.05 / meters }]), sampleRate);
        expect(result.meters).not.toBeNull();
        expect(Math.abs(result.meters! - meters)).toBeLessThan(0.05);
      });
    }
  }

  it('picks the wall over a weaker echo and reports both', () => {
    const echoes = [
      { meters: 1.4, volume: 0.01 },
      { meters: 2, volume: 0.03 },
    ];
    const result = findEcho(record(48000, echoes), 48000);
    expect(result.meters).toBeCloseTo(2, 1);
    expect(result.peaks.some((peak) => Math.abs(peak.meters - 1.4) < 0.05)).toBe(true);
  });

  it('still finds the direct sound when the echo is louder', () => {
    const result = findEcho(record(48000, [{ meters: 1, volume: 0.7 }]), 48000);
    expect(result.meters).toBeCloseTo(1, 1);
  });

  it('detects nothing when there is no echo', () => {
    expect(findEcho(record(48000, []), 48000)).toMatchObject({ heardChirp: true, meters: null });
  });

  it('says when the chirp was not heard', () => {
    const silence = new Float32Array(48000 * 2);
    expect(findEcho(silence, 48000).heardChirp).toBe(false);
    expect(findEcho(record(48000, [], 0.02, 0), 48000).heardChirp).toBe(false);
  });
});
