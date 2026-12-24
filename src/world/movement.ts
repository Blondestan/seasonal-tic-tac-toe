export interface Spot {
  x: number;
  z: number;
}

export interface Obstacle {
  centre: Spot;
  radius: number;
}

/** The signed angle from one heading to another, always the short way round. */
export function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * Moves a position out of a circle. When the target lies straight behind the circle,
 * it also steps sideways, or the walker would push against the middle forever.
 */
export function pushOut(position: Spot, centre: Spot, radius: number, target: Spot): Spot {
  const distance = Math.hypot(position.x - centre.x, position.z - centre.z);
  if (distance >= radius) return { x: position.x, z: position.z };

  const angle = Math.atan2(position.z - centre.z, position.x - centre.x);
  const targetAngle = Math.atan2(target.z - centre.z, target.x - centre.x);
  const targetIsOutside = Math.hypot(target.x - centre.x, target.z - centre.z) > radius;
  const isBehind = Math.abs(shortestTurn(angle, targetAngle)) > Math.PI - 0.1;
  const outward = targetIsOutside && isBehind ? angle + 0.1 : angle;
  return { x: centre.x + Math.cos(outward) * radius, z: centre.z + Math.sin(outward) * radius };
}

/** Moves a position out of every obstacle, at most `longestStep` for each, so nothing jumps. */
export function keepClear(position: Spot, obstacles: readonly Obstacle[], target: Spot, longestStep: number): Spot {
  return obstacles.reduce((spot, { centre, radius }) => {
    const outside = pushOut(spot, centre, radius, target);
    const distance = Math.hypot(outside.x - spot.x, outside.z - spot.z);
    const part = distance > longestStep ? longestStep / distance : 1;
    return { x: spot.x + (outside.x - spot.x) * part, z: spot.z + (outside.z - spot.z) * part };
  }, position);
}
