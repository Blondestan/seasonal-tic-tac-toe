import { CELL_COUNT } from '../game/rules';
import type { Season } from '../season';
import type { Obstacle, Spot } from './movement';

export const SPACING = 3.3;
export const PLOT_RADIUS = 1.3;
export const ISLET_RADIUS = 1.12;

/** How far the lines of the board are from its middle. */
export const LINE = SPACING / 2;
const LINE_END = SPACING * 1.5 + 0.35;

/** Where lanterns stand at night: at both ends of each of the four lines of the board. */
export const LANTERN_SPOTS: readonly Spot[] = [-LINE, LINE].flatMap((line) =>
  [-LINE_END, LINE_END].flatMap((end) => [
    { x: line, z: end },
    { x: end, z: line },
  ]),
);

/** The rival keeps its spot. At sea it sits on an island of its own. */
export const RIVAL_SPOT: Spot = { x: 3.3, z: -6.4 };

const PLOT_TOP = 0.23;
const PATH_TOP = 0.07;
const ISLET_TOP = 0.26;
const PATH_HALF_WIDTH = 0.2;
const SKI_REACH = 0.85;

/** Stepping ashore happens closer in than setting sail, so the boat cannot flicker at the edge. */
const LANDING_RADIUS = 1.25;
const LAUNCH_RADIUS = 1.4;

export function cellCentre(index: number): Spot {
  return { x: ((index % 3) - 1) * SPACING, z: (Math.floor(index / 3) - 1) * SPACING };
}

function isNearCell(spot: Spot, radius: number): boolean {
  return Array.from({ length: CELL_COUNT }, (_, index) => cellCentre(index)).some(
    (centre) => Math.hypot(spot.x - centre.x, spot.z - centre.z) < radius,
  );
}

export function isAshore(spot: Spot, wasAshore: boolean): boolean {
  return isNearCell(spot, wasAshore ? LAUNCH_RADIUS : LANDING_RADIUS);
}

function heightAt({ x, z }: Spot): number {
  if (isNearCell({ x, z }, PLOT_RADIUS + 0.08)) return PLOT_TOP;
  const end = SPACING * 1.5 + 0.1;
  const isOnPath = [x, z].some((side) => Math.abs(Math.abs(side) - SPACING / 2) < PATH_HALF_WIDTH);
  return isOnPath && Math.abs(x) < end && Math.abs(z) < end ? PATH_TOP : 0;
}

/** How high the player stands. Skis rest on the highest ground under their whole length. */
export function standingHeight(season: Season, spot: Spot, heading: number, ashore: boolean): number {
  if (season === 'summer') return ashore ? ISLET_TOP : 0;
  if (season !== 'winter') return heightAt(spot);
  const heights = [-1, -0.5, 0, 0.5, 1].map((part) =>
    heightAt({
      x: spot.x + Math.sin(heading) * SKI_REACH * part,
      z: spot.z + Math.cos(heading) * SKI_REACH * part,
    }),
  );
  return Math.max(...heights);
}

/** Everything that the player walks or sails around. */
export function obstaclesIn(season: Season, planted: Iterable<number>, isDark: boolean): Obstacle[] {
  const rival = { centre: RIVAL_SPOT, radius: season === 'summer' ? 2 : 1 };
  const plots = Array.from(planted, (index) => ({ centre: cellCentre(index), radius: PLOT_RADIUS + 0.15 }));
  if (!isDark) return [...plots, rival];
  // A lantern on the edge of the rival's circle would leave a notch between them that traps the player.
  const lanterns = LANTERN_SPOTS.filter(
    ({ x, z }) => Math.hypot(x - RIVAL_SPOT.x, z - RIVAL_SPOT.z) > rival.radius,
  ).map((centre) => ({ centre, radius: 0.5 }));
  return [...plots, ...lanterns, rival];
}
