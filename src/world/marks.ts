import type { Mark } from '../game/rules';
import type { Season } from '../season';
import { Model } from './model';
import { daisy, grapes, pumpkin, tulip } from './props';

const RADIUS = 0.78;

/** Copies one item along both diagonals of a plot. */
function crossOf(item: Model, perArm: number, size: number): Model {
  const model = new Model();
  for (const slant of [-1, 1]) {
    for (let i = 0; i < perArm; i++) {
      const along = (i / (perArm - 1)) * 2 - 1;
      if (slant === 1 && along === 0) continue;
      model.include(item, { at: [along * 0.72, 0, along * 0.72 * slant], size });
    }
  }
  return model;
}

function ringOf(item: Model, count: number, size: number): Model {
  const model = new Model();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    model.include(item, { at: [Math.cos(angle) * RADIUS, 0, Math.sin(angle) * RADIUS], size, turn: [0, angle, 0] });
  }
  return model;
}

function plankCross(): Model {
  const model = new Model();
  for (const slant of [-1, 1]) {
    model.box([2.1, 0.2, 0.42], slant === 1 ? '#b2362a' : '#c9473a', {
      at: [0, slant === 1 ? 0.3 : 0.14, 0],
      turn: [0, (slant * Math.PI) / 4, 0],
    });
  }
  return model;
}

function lifebuoy(): Model {
  const model = new Model();
  const segments = 16;
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    model.box([0.36, 0.34, 0.4], i % 4 < 2 ? '#fffaf0' : '#0f6f86', {
      at: [Math.cos(angle) * RADIUS, 0.2, Math.sin(angle) * RADIUS],
      turn: [0, -angle, 0],
    });
  }
  return model;
}

function candyCross(): Model {
  const model = new Model();
  const stripes = 8;
  for (const slant of [-1, 1]) {
    for (let i = 0; i < stripes; i++) {
      const along = ((i + 0.5) / stripes) * 2.1 - 1.05;
      model.tube(0.16, 0.16, 2.1 / stripes, i % 2 ? '#fffaf0' : '#d0202c', {
        at: [along * Math.SQRT1_2, slant === 1 ? 0.42 : 0.17, along * Math.SQRT1_2 * -slant],
        turn: [0, (slant * Math.PI) / 4, Math.PI / 2],
      }, 8);
    }
  }
  return model;
}

function wreath(): Model {
  const model = new Model();
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const at = [Math.cos(angle) * RADIUS, 0.18, Math.sin(angle) * RADIUS] as const;
    model.ball(0.27, i % 2 ? '#1f5a41' : '#2f7d5a', { at });
    if (i % 3 === 0) model.ball(0.1, '#ff5a4e', { at: [at[0], 0.44, at[2]], glow: true });
  }
  return model;
}

const MARKS: Readonly<Record<Season, Readonly<Record<Mark, () => Model>>>> = {
  spring: { X: () => crossOf(tulip('#c93b66'), 5, 1.25), O: () => ringOf(daisy(), 10, 1.9) },
  summer: { X: plankCross, O: lifebuoy },
  autumn: { X: () => crossOf(grapes(), 5, 1.75), O: () => ringOf(pumpkin(), 8, 0.88) },
  winter: { X: candyCross, O: wreath },
};

export function buildMark(season: Season, mark: Mark): Model {
  return MARKS[season][mark]();
}
