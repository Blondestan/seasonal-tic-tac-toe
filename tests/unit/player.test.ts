import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Motion, Player } from '../../src/world/characters';
import { cellCentre, isAshore, standingHeight } from '../../src/world/terrain';

const still: Motion = { speed: 0, delta: 0.05, time: 0, cheer: 0, ground: 0, afloat: true };

function animateFor(player: Player, frames: number, motion: Partial<Motion>): void {
  for (let frame = 0; frame < frames; frame++) player.animate({ ...still, ...motion, time: frame * 0.05 });
}

describe('skiing', () => {
  it('keeps the skis on top of the snow at full speed', () => {
    const player = new Player('winter');
    for (let frame = 0; frame < 60; frame++) {
      player.animate({ ...still, speed: 7.5 });
      expect(new Box3().setFromObject(player.root, true).min.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('lifts the skis as soon as their tips reach a raised plot', () => {
    const { x, z } = cellCentre(7);
    const inFront = { x, z: z + 1.9 };
    expect(standingHeight('winter', inFront, Math.PI, false)).toBeGreaterThan(0.2);
    expect(standingHeight('spring', inFront, Math.PI, false)).toBe(0);
  });
});

describe('sailing', () => {
  it('leaves the boat on an island and gets it back on the water', () => {
    const player = new Player('summer');
    animateFor(player, 5, {});
    expect(player.isInBoat).toBe(true);
    animateFor(player, 20, { afloat: false, ground: 0.26 });
    expect(player.isInBoat).toBe(false);
    expect(new Box3().setFromObject(player.root, true).min.y).toBeGreaterThan(0.2);
    animateFor(player, 20, {});
    expect(player.isInBoat).toBe(true);
  });

  it('does not flicker between boat and beach at the edge', () => {
    const { x, z } = cellCentre(4);
    const edge = { x: x + 1.32, z };
    expect(isAshore(edge, false)).toBe(false);
    expect(isAshore(edge, true)).toBe(true);
    expect(isAshore({ x: x + 1.65, z }, true)).toBe(false);
  });
});
