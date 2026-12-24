import { describe, expect, it } from 'vitest';
import { pushOut, shortestTurn } from '../../src/world/movement';

const centre = { x: 0, z: 0 };

describe('movement', () => {
  it.each([-4, -2, 0, 2, 4])('does not spin back after %i half turns', (halfTurns) => {
    expect(shortestTurn(Math.PI * halfTurns, 0)).toBeCloseTo(0);
  });

  it('turns the short way round', () => {
    expect(shortestTurn(3, -3)).toBeCloseTo(2 * Math.PI - 6);
  });

  it('leaves a position outside the circle alone', () => {
    expect(pushOut({ x: 3, z: 0 }, centre, 1, { x: 9, z: 0 })).toEqual({ x: 3, z: 0 });
  });

  it('gets past an island that stands right in the way', () => {
    const target = { x: 0, z: -4 };
    let boat = { x: 0, z: 4 };
    for (let step = 0; step < 400; step++) {
      const gap = Math.hypot(target.x - boat.x, target.z - boat.z);
      if (gap < 0.1) break;
      const moved = { x: boat.x + ((target.x - boat.x) / gap) * 0.05, z: boat.z + ((target.z - boat.z) / gap) * 0.05 };
      boat = pushOut(moved, centre, 1.5, target);
    }
    expect(Math.hypot(target.x - boat.x, target.z - boat.z)).toBeLessThan(0.1);
  });
});
