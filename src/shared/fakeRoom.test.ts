import { describe, expect, it } from 'vitest';
import { fakeChair, fakeRoomDots, fakeWalls } from './fakeRoom';

const walls = fakeRoomDots.filter((dot) => dot.quality === 'measured');
const chair = fakeRoomDots.filter((dot) => dot.quality === 'estimated');

describe('fake room', () => {
  it('has a wall on each side at the listed distance', () => {
    expect(Math.max(...walls.map((dot) => dot.position.z))).toBe(fakeWalls.ahead);
    expect(Math.max(...walls.map((dot) => dot.position.x))).toBe(fakeWalls.right);
    expect(Math.min(...walls.map((dot) => dot.position.z))).toBe(-fakeWalls.behind);
    expect(Math.min(...walls.map((dot) => dot.position.x))).toBe(-fakeWalls.left);
  });

  it('has nothing inside the walls except the chair', () => {
    const { ahead, right, behind, left } = fakeWalls;
    const floating = walls.filter(
      ({ position: { x, z } }) => x !== right && x !== -left && z !== ahead && z !== -behind,
    );
    expect(floating).toEqual([]);
  });

  it('has the chair dots around the chair item', () => {
    expect(chair.length).toBeGreaterThan(0);
    for (const { position } of chair) {
      expect(Math.abs(position.x - fakeChair.position.x)).toBeLessThan(0.21);
      expect(Math.abs(position.z - fakeChair.position.z)).toBeLessThan(0.21);
    }
  });
});
