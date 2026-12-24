import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SEASONS } from '../../src/season';
import { bakeLamps } from '../../src/world/lamps';
import { moodFor } from '../../src/world/lighting';
import { Model } from '../../src/world/model';
import { PROP_LIGHTS, boardLights } from '../../src/world/nightlights';
import { PROPS } from '../../src/world/props';
import { cellCentre } from '../../src/world/terrain';
import { THEMES } from '../../src/world/themes';

describe('night', () => {
  it.each(SEASONS)('leaves full daylight in %s exactly as it was', (season) => {
    const { sky, sun, ambient } = THEMES[season];
    const mood = moodFor(THEMES[season], { day: 1, glow: 0, lamps: 0 });
    expect(mood.sky.getHex()).toBe(new Color(sky).getHex());
    expect(mood.sun.getHex()).toBe(new Color(sun.color).getHex());
    expect(mood.above.getHex()).toBe(new Color(ambient.above).getHex());
    expect([mood.sunPower, mood.ambient]).toEqual([sun.strength, ambient.strength]);
    expect(mood.shade.getHex()).toBe(new Color('#ffffff').getHex());
  });

  it.each(SEASONS)('lights every plot in %s', (season) => {
    const { lamps } = boardLights(season);
    for (let index = 0; index < 9; index++) {
      const { x, z } = cellCentre(index);
      const plot = new BufferGeometry();
      plot.setAttribute('position', new BufferAttribute(new Float32Array([x, 0.25, z]), 3));
      plot.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0]), 3));
      bakeLamps(plot, [lamps]);
      expect(plot.getAttribute('lamp').getX(0)).toBeGreaterThan(0.15);
    }
  });

  it('gives less light further away, and never too much', () => {
    const lamp = { at: new Vector3(0, 3, 0), color: new Color('#ffffff'), reach: 6 };
    const brightest = (count: number, offset: Vector3) => {
      const box = new BoxGeometry();
      bakeLamps(box, [Array(count).fill(lamp)], offset);
      return Math.max(...box.getAttribute('lamp').array);
    };
    expect(brightest(1, new Vector3())).toBeGreaterThan(brightest(1, new Vector3(4, 0, 0)));
    expect(brightest(1, new Vector3(20, 0, 0))).toBe(0);
    expect(brightest(50, new Vector3())).toBeLessThanOrEqual(1.101);
  });

  it('moves lamps along with the model that holds them', () => {
    const lantern = new Model().ball(1, '#ffffff', { at: [0, 1, 0], glow: 4 });
    const [lamp] = new Model().include(lantern, { at: [5, 0, 0], size: 2 }).lamps;
    expect(lamp?.at.toArray()).toEqual([5, 2, 0]);
    expect(lamp?.reach).toBe(4);
  });

  it('only hangs lights on scenery that exists', () => {
    expect(Object.keys(PROP_LIGHTS).filter((kind) => !Object.hasOwn(PROPS, kind))).toEqual([]);
  });
});
