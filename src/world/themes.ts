import type { Season } from '../season';

export interface Theme {
  sky: string;
  ground: readonly [string, string];
  plot: readonly [rim: string, top: string];
  path: string;
  sun: { color: string; strength: number; from: readonly [number, number, number] };
  ambient: { above: string; below: string; strength: number };
  drift: { color: string; count: number; size: number; fall: number; sway: number };
}

export const THEMES: Readonly<Record<Season, Theme>> = {
  spring: {
    sky: '#cfe8ee',
    ground: ['#86b84f', '#98c65f'],
    plot: ['#8a6240', '#a9d274'],
    path: '#e6cf9d',
    sun: { color: '#fff1d0', strength: 2.7, from: [-9, 17, 9] },
    ambient: { above: '#e4f3ff', below: '#8fae5a', strength: 1.5 },
    drift: { color: '#f8c4d6', count: 90, size: 0.2, fall: 0.5, sway: 0.9 },
  },
  summer: {
    sky: '#8fdbe4',
    ground: ['#1b9db4', '#27b0c2'],
    plot: ['#e4c184', '#f0d8a4'],
    path: '#f7f3e6',
    sun: { color: '#fff4d6', strength: 3, from: [7, 19, 7] },
    ambient: { above: '#d9f6ff', below: '#4fb5bd', strength: 1.5 },
    drift: { color: '#ffffff', count: 26, size: 0.14, fall: 0.12, sway: 1.5 },
  },
  autumn: {
    sky: '#ecc48f',
    ground: ['#c2a05a', '#cfae68'],
    plot: ['#5b3a24', '#8a5c38'],
    path: '#dcbd85',
    sun: { color: '#ffd59a', strength: 2.9, from: [-13, 12, 7] },
    ambient: { above: '#ffe6c2', below: '#8a6a3a', strength: 1.4 },
    drift: { color: '#d9632a', count: 80, size: 0.24, fall: 0.8, sway: 1.2 },
  },
  winter: {
    sky: '#93abc9',
    ground: ['#eef5fc', '#ffffff'],
    plot: ['#a9c3dc', '#cfe0f0'],
    path: '#b4cbe2',
    sun: { color: '#ffe3c4', strength: 2.1, from: [-10, 14, 8] },
    ambient: { above: '#c3d6f0', below: '#b7c8e2', strength: 2.1 },
    drift: { color: '#ffffff', count: 260, size: 0.15, fall: 1.3, sway: 0.5 },
  },
};
