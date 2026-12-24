import type { Season } from '../season';
import type { Flies } from './lamps';
import { Model } from './model';
import { DARK_WOOD, SNOW, WARM_LIGHT, pumpkin } from './props';
import { LANTERN_SPOTS, LINE } from './terrain';

const LANTERN_REACH = 5.5;
const PATH_LIGHT_REACH = 4;
const TREE_LIGHT_REACH = 2.2;
const PINK_LIGHT = '#ffb0c8';
const CHRISTMAS = ['#ff5b4d', '#ffd27a', '#6fe08a', '#7cc4ff'] as const;

function paperLantern(index: number): Model {
  return new Model()
    .box([0.08, 1.35, 0.08], DARK_WOOD, { at: [0, 0.67, 0] })
    .box([0.42, 0.06, 0.06], DARK_WOOD, { at: [0.15, 1.32, 0] })
    .ball(0.24, index % 2 ? PINK_LIGHT : WARM_LIGHT, { at: [0.3, 1.05, 0], glow: LANTERN_REACH });
}

function torch(): Model {
  return new Model()
    .tube(0.26, 0.32, 0.16, '#b2362a', { at: [0, 0.04, 0] }, 9)
    .tube(0.06, 0.05, 0.85, DARK_WOOD, { at: [0, 0.5, 0] }, 6)
    .tube(0.15, 0.09, 0.2, '#4b4640', { at: [0, 0.95, 0] }, 7)
    .ball(0.2, '#ffa648', { at: [0, 1.18, 0], size: [1, 1.5, 1], glow: LANTERN_REACH });
}

function carvedPumpkin(): Model {
  const model = pumpkin();
  const light = '#ffc23d';
  for (const side of [-1, 1]) model.box([0.09, 0.09, 0.04], light, { at: [side * 0.1, 0.25, 0.32], glow: 1.5 });
  return model.box([0.24, 0.06, 0.04], light, { at: [0, 0.12, 0.33], glow: LANTERN_REACH });
}

function snowLantern(): Model {
  return new Model()
    .box([0.44, 0.12, 0.44], '#4a3a34', { at: [0, 0.06, 0] })
    .box([0.3, 0.4, 0.3], '#ffc866', { at: [0, 0.32, 0], glow: LANTERN_REACH })
    .box([0.44, 0.06, 0.44], '#4a3a34', { at: [0, 0.55, 0] })
    .tube(0, 0.33, 0.24, SNOW, { at: [0, 0.7, 0], turn: [0, Math.PI / 4, 0] }, 4);
}

interface NightLook {
  lantern: (index: number) => Model;
  /** The small lights where the lines of the board cross. */
  crossing: string;
  flies: Flies | null;
}

export const NIGHT_LOOKS: Readonly<Record<Season, NightLook>> = {
  spring: { lantern: paperLantern, crossing: '#ffdc8c', flies: { color: '#dcff7a', count: 45, between: [0.5, 2.2] } },
  // Plankton that shines in the waves.
  summer: { lantern: torch, crossing: '#ffd27a', flies: { color: '#6ff0ff', count: 60, between: [0.1, 0.25] } },
  autumn: {
    lantern: () => new Model().include(carvedPumpkin(), { size: 1.25 }),
    crossing: '#ffc866',
    flies: { color: '#ffc05a', count: 30, between: [0.5, 2.2] },
  },
  winter: { lantern: snowLantern, crossing: '#ffe0a0', flies: null },
};

/** Lanterns around the board and small lights inside it, so every plot can be read in the dark. */
export function boardLights(season: Season): Model {
  const { lantern, crossing } = NIGHT_LOOKS[season];
  const model = new Model();
  LANTERN_SPOTS.forEach(({ x, z }, index) => model.include(lantern(index), { at: [x, 0, z] }));
  for (const x of [-LINE, LINE]) {
    for (const z of [-LINE, LINE]) model.ball(0.12, crossing, { at: [x, 0.16, z], glow: PATH_LIGHT_REACH });
  }
  return model;
}

function pineLights(): Model {
  const model = new Model();
  for (let i = 0; i < 10; i++) {
    const down = i / 9;
    const radius = 0.22 + down * 0.68;
    model.ball(0.09, CHRISTMAS[i % CHRISTMAS.length] ?? WARM_LIGHT, {
      at: [Math.cos(i * 1.9) * radius, 2.5 - down * 1.9, Math.sin(i * 1.9) * radius],
      glow: TREE_LIGHT_REACH,
    }, 0);
  }
  return model;
}

function treeLanterns(): Model {
  return new Model()
    .ball(0.15, WARM_LIGHT, { at: [0.75, 1.25, 0.75], glow: TREE_LIGHT_REACH })
    .ball(0.15, PINK_LIGHT, { at: [-0.8, 1.3, 0.65], glow: TREE_LIGHT_REACH })
    .ball(0.15, '#ffe9b8', { at: [0.05, 1.15, 1.15], glow: TREE_LIGHT_REACH });
}

function litWindows(): Model {
  const model = new Model();
  for (const x of [-0.95, 0.95]) model.box([0.5, 0.5, 0.06], WARM_LIGHT, { at: [x, 0.95, 1.3], glow: 4 });
  return model;
}

/** What each kind of scenery adds in the dark, in the coordinates of that prop. */
export const PROP_LIGHTS: Readonly<Record<string, () => Model>> = {
  barn: () => new Model().ball(0.17, WARM_LIGHT, { at: [0, 1.85, 1.65], glow: 4.5 }),
  blossomTree: treeLanterns,
  cart: () => new Model().include(carvedPumpkin(), { at: [0, 0, 2.9], size: 1.3 }),
  cottage: litWindows,
  galleon: () =>
    new Model()
      .ball(0.17, WARM_LIGHT, { at: [0, 1.9, -2.1], glow: 4 })
      .ball(0.17, WARM_LIGHT, { at: [0, 1.4, 2.1], glow: 4 }),
  palmIsland: () => new Model().include(torch(), { at: [0.5, 0.25, 1] }),
  pumpkinPatch: () => new Model().include(carvedPumpkin(), { at: [0, 0, 0.95], size: 1.1 }),
  snowPine: pineLights,
  vineRow: () => {
    const model = new Model();
    for (let x = -1.6; x <= 1.61; x += 0.8) model.ball(0.09, WARM_LIGHT, { at: [x, 1.32, 0.05], glow: TREE_LIGHT_REACH }, 0);
    return model;
  },
  windmill: () => new Model().ball(0.17, WARM_LIGHT, { at: [0, 1.3, 1.35], glow: 4 }),
};
