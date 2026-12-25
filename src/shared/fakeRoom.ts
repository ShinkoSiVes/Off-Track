import type { Dot, FoundItem, Quality, Vec3 } from './types';

// A made-up room to build against until the real scan works.
// The user is at 0, 0, 0 with the phone held 1.4 m above the floor.

const DOT_SPACING = 0.25;
const FLOOR = -1.4;
const CEILING = 1.1;

/** Meters from the user to each wall. All four differ, so a mixed-up direction is easy to notice. */
export const fakeWalls = { ahead: 3, right: 2, behind: 2.5, left: 1.5 };

/** Ahead and to the right, at heading 45. */
export const fakeChair: FoundItem = {
  label: 'chair',
  position: { x: 1, y: -0.95, z: 1 },
  score: 0.9,
};

/** Evenly spaced numbers from start to end, including both. */
function steps(start: number, end: number, spacing: number): number[] {
  const count = Math.round((end - start) / spacing);
  return Array.from({ length: count + 1 }, (_, i) => start + ((end - start) * i) / count);
}

function dot(x: number, y: number, z: number, quality: Quality): Dot {
  const position: Vec3 = { x, y, z };
  return { position, quality };
}

function wallDots(): Dot[] {
  const { ahead, right, behind, left } = fakeWalls;
  const dots: Dot[] = [];
  for (const y of steps(FLOOR, CEILING, DOT_SPACING)) {
    for (const x of steps(-left, right, DOT_SPACING)) {
      dots.push(dot(x, y, ahead, 'measured'), dot(x, y, -behind, 'measured'));
    }
    for (const z of steps(-behind, ahead, DOT_SPACING)) {
      dots.push(dot(right, y, z, 'measured'), dot(-left, y, z, 'measured'));
    }
  }
  return dots;
}

/** A 40 cm seat with a backrest on the side farthest from the user. */
function chairDots(): Dot[] {
  const { x, y, z } = fakeChair.position;
  const dots: Dot[] = [];
  for (const dx of steps(-0.2, 0.2, 0.1)) {
    for (const dz of steps(-0.2, 0.2, 0.1)) dots.push(dot(x + dx, y, z + dz, 'estimated'));
    for (const dy of steps(0.1, 0.4, 0.1)) dots.push(dot(x + dx, y + dy, z + 0.2, 'estimated'));
  }
  return dots;
}

/** Walls are "measured" and the chair is "estimated", so both kinds get tested. */
export const fakeRoomDots: Dot[] = [...wallDots(), ...chairDots()];
