import { describe, expect, it } from 'vitest';
import { makeChirp, PERIOD_SECONDS, type Scoring } from './echo';
import { allFilters, bandPass, combine, findFilteredEcho, getProfiles, isClipping, speedOfSound, type Correction, type Filters } from './filters';

const RATE = 48000;
const PERIOD = PERIOD_SECONDS * RATE;
const plain: Correction = { temperature: 20, offset: 0, ringing: null };

type Echo = { meters: number; volume: number };

function record(echoes: Echo[], { noise = 0.002, hum = 0, seed = 1 } = {}) {
  let state = seed;
  const random = () => (state = (state * 48271) % 2147483647) / 1073741823.5 - 1;
  const quiet = (length: number) =>
    new Float32Array(length).map((_, i) => noise * random() + hum * Math.sin((2 * Math.PI * 200 * i) / RATE));
  const recording = quiet(PERIOD * 12);
  const chirp = makeChirp(RATE);
  for (const { meters, volume } of [{ meters: 0, volume: 0.5 }, ...echoes]) {
    const delay = 6000 + Math.round((meters * 2 * RATE) / 343);
    for (let start = delay - PERIOD; start < recording.length; start += PERIOD) {
      chirp.forEach((value, i) => {
        if (start + i >= 0 && start + i < recording.length) recording[start + i] += value * volume;
      });
    }
  }
  return { background: quiet(14400), recording, sampleRate: RATE };
}

function find(heard: ReturnType<typeof record>, correction = plain, filters: Filters = allFilters, scoring?: Scoring) {
  return findFilteredEcho(getProfiles(heard, filters.bandPass), RATE, filters, correction, scoring);
}

describe('filtered echo', () => {
  for (const meters of [1, 2, 3]) {
    it(`finds a clean echo and a noisy echo at ${meters} m`, () => {
      const echo = [{ meters, volume: 0.03 / meters }];
      expect(find(record(echo)).meters).toBeCloseTo(meters, 1);
      expect(find(record(echo, { noise: 0.01, hum: 0.2 })).meters).toBeCloseTo(meters, 1);
    });
  }

  it('detects nothing without an echo, or with one out of range', () => {
    expect(find(record([])).meters).toBeNull();
    expect(find(record([{ meters: 0.3, volume: 0.05 }])).meters).toBeNull();
    expect(find(record([{ meters: 3.4, volume: 0.05 }])).meters).toBeNull();
    expect(find(record([], { noise: 0 })).meters).toBeNull();
  });

  it('picks between echoes in three ways', () => {
    const wall = { meters: 1, volume: 0.012 };
    const heard = record([wall, { meters: 1.6, volume: 0.015 }, { meters: 2.8, volume: 0.01 }]);
    expect(find(heard, plain, allFilters, 'nearest').meters).toBeCloseTo(1, 1);
    expect(find(heard, plain, allFilters, 'loudest').meters).toBeCloseTo(1.6, 1);
    expect(find(heard, plain, allFilters, 'boosted').meters).toBeCloseTo(2.8, 1);
  });

  it('ignores a door slam', () => {
    const heard = record([{ meters: 2, volume: 0.015 }]);
    const slam = record([], { noise: 0.4, seed: 7 }).recording;
    for (let i = PERIOD * 5; i < PERIOD * 6; i++) heard.recording[i] += slam[i];
    expect(find(heard).meters).toBeCloseTo(2, 1);
  });

  it('survives a dropped 4 ms block of audio', () => {
    const heard = record([{ meters: 2, volume: 0.015 }]);
    heard.recording.copyWithin(PERIOD * 5, PERIOD * 5 + 192);
    expect(find(heard).meters).toBeCloseTo(2, 1);
  });

  it('subtracts saved ringing', () => {
    const ring = { meters: 1.2, volume: 0.04 };
    const ringing = combine(getProfiles(record([ring], { seed: 3 }), true).profiles);
    const heard = record([ring, { meters: 2, volume: 0.01 }]);
    expect(find(heard).meters).toBeCloseTo(1.2, 1);
    expect(find(heard, { ...plain, ringing }).meters).toBeCloseTo(2, 1);
  });

  it('says nothing when the chirps disagree', () => {
    const near = record([{ meters: 1, volume: 0.03 }]);
    const far = record([{ meters: 2.5, volume: 0.03 }]);
    for (let i = 0; i < near.recording.length; i++) {
      if (Math.floor(i / PERIOD) % 2) near.recording[i] = far.recording[i];
    }
    expect(find(near).meters).toBeNull();
  });

  it('applies the offset and temperature, and keeps the uncalibrated value', () => {
    const heard = record([{ meters: 3, volume: 0.01 }]);
    const result = find(heard, { ...plain, offset: 0.1 });
    expect(result.uncalibrated! - result.meters!).toBeCloseTo(0.1, 5);
    expect(speedOfSound(30)).toBeCloseTo(349, 5);
    expect(find(heard, { ...plain, temperature: 30 }).meters! - result.uncalibrated!).toBeCloseTo(0.05, 1);
  });

  it('keeps 5 to 10 kHz and spots clipping', () => {
    const tone = (hz: number) => new Float32Array(4800).map((_, i) => Math.sin((2 * Math.PI * hz * i) / RATE));
    const peak = (hz: number) => Math.max(...bandPass(tone(hz), RATE).slice(200, -200));
    expect(peak(7500)).toBeGreaterThan(0.95);
    expect(peak(1000)).toBeLessThan(0.01);
    expect(isClipping({ ...record([]), recording: tone(1000) })).toBe(true);
    expect(isClipping(record([]))).toBe(false);
  });
});
